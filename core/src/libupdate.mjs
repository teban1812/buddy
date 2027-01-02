// What a project follows of its library and the move to a newer version of it (R103, R152): the project keeps the version it was born with
// (docs/standards/ORIGIN.md); the digest and the board say when the library has published a newer one and what changed in what the project
// follows; `buddy library update` shows that difference and, with the owner's yes, applies it, moves the pin and records the decision, or
// records the decision to stay. Only evergreen files follow the library: never the base application, the files born with the project
// (`lifecycle: birth`), its answers, its decisions or its changes.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDocument } from './frontmatter.mjs';
import { ORIGIN_NOTE, GENERAL, NORMATIVE, OPEN_VALUE, fetchLibrary, latestTag, compareVersions, looksRemote, readSteps, readPrompts, readProfiles } from './init.mjs';
import { FULL, recordFiles } from './toolfiles.mjs';
import { decideV0 } from './decide.mjs';
import { commitApproval, approvalNote, spawnSync } from './proc.mjs';
import { buddyDir, ensureBuddyDir, isGitRepo, writeAtomic } from './gitdir.mjs';
import { libraryChangeLine as changeLine } from './digest.mjs';

const ORIGIN = `docs/standards/${ORIGIN_NOTE}`;
const slash = p => p.split(path.sep).join('/');
const readText = f => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };
const today = now => String(now).slice(0, 10);

// The pin, as init wrote it in docs/standards/ORIGIN.md: { library, version, commit, profile, stayed (the version the owner chose to stay away from) },
// or null for a project not born from a library. version is null when the library had no version tags (nothing to compare).
export function readPin(repo) {
  const t = readText(path.join(repo, ORIGIN)); const library = t && /^- Library: `([^`]+)`/m.exec(t)?.[1]; if (!library) return null;
  return { library, local: !looksRemote(library), version: /^- Version requested: (?:latest: )?`([^`]+)`/m.exec(t)?.[1] ?? null,
    commit: /^- Commit: `([0-9a-f]+)`/m.exec(t)?.[1] ?? null, profile: /^- Profile: `([^`]+)`/m.exec(t)?.[1] ?? null, stayed: /^- Stayed at `[^`]+` rather than `([^`]+)`/m.exec(t)?.[1] ?? null };
}

// The library's version tags (git tag in a folder, git ls-remote for a URL); it throws when the library cannot be read.
function listTags(pin, timeout = 20000) {
  const r = pin.local ? spawnSync('git', ['tag'], { cwd: pin.library, encoding: 'utf8', timeout })
    : spawnSync('git', ['ls-remote', '--tags', pin.library], { cwd: os.tmpdir(), encoding: 'utf8', timeout, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } });
  const slow = r.error?.code === 'ETIMEDOUT';   // it did not answer in time: no reason to read in what git had written until then
  const git = slow ? `timed out after ${timeout / 1000} seconds` : (r.stderr || r.error?.message || '').trim().split('\n').pop() || 'git gave no reason';
  if (r.status !== 0) throw Object.assign(new Error(`could not read the versions of the library ${pin.library}: ${git}`), { git, slow });
  return r.stdout.split('\n').map(l => (l.includes('\t') ? l.split('\t')[1] : l).trim().replace(/^refs\/tags\//, '').replace(/\^\{\}$/, '')).filter(Boolean);
}
export const newestTag = (pin, timeout = 20000) => latestTag(listTags(pin, timeout));
// Both Buddy (vX.Y.Z) and panel (panel-vX.Y.Z) newest tags from the same tag listing (D-2027-01-02-2f76).
export function newestTags(pin, timeout = 20000) {
  const tags = listTags(pin, timeout);
  return { latest: latestTag(tags), panelLatest: latestTag(tags.filter(t => t.startsWith('panel-v')).map(t => t.slice(6))) };
}
// Why the library could not be read, from git's own words (say-when-library-unreadable): null when there is no internet (the host is not found, the time
// ran out), which is not said; else 'credentials' (it asks for a user name or refuses them), 'missing' (the address does not exist) or 'refused'.
export const unreadable = said => /could not resolve host|timed? ?out|network is unreachable/i.test(said) ? null
  : /username|password|authenticat|terminal prompts|permission denied|\b40[13]\b/i.test(said) ? 'credentials' : /not found|does not exist|not a git repository|ENOENT|\b404\b/i.test(said) ? 'missing' : 'refused';
export const isNewer = (a, b) => { try { return compareVersions(a, b) > 0; } catch { return false; } };

// The files of a fetched library that the project follows: Map(project path -> library file). A file says its lifecycle in its front matter;
// without one, the general standards, the profile's steps (those the project has), its saved prompts and the normative index follow the
// library, and the profile's own standards are born with the project (R103, R152). The questions are asked only at birth: nothing to update.
function followed(dir, profile, repo) {
  const out = new Map();
  const add = (from, to, kind) => {
    const base = path.join(dir, from); if (!fs.existsSync(base)) return;
    const files = fs.statSync(base).isFile() ? [base] : fs.readdirSync(base, { recursive: true, withFileTypes: true }).filter(e => e.isFile() && e.name !== '.git').map(e => path.join(e.parentPath ?? e.path, e.name));
    for (const f of files) {
      const lc = f.endsWith('.md') ? parseDocument(fs.readFileSync(f, 'utf8')).data?.lifecycle : null;
      if ((lc || kind) === 'evergreen') out.set(fs.statSync(base).isFile() ? to : `${to}/${slash(path.relative(base, f))}`, f);
    }
  };
  add(`standards/${GENERAL}`, `docs/standards/${GENERAL}`, 'evergreen');
  add('normative/index.md', NORMATIVE, 'evergreen');
  if (profile) {
    add(`standards/${profile}`, `docs/standards/${profile}`, 'birth');
    for (const s of readSteps(dir).filter(s => s.profiles.includes(profile) && fs.existsSync(path.join(repo, 'docs', 'steps', s.id)))) add(`steps/${s.id}`, `docs/steps/${s.id}`, 'evergreen');
    for (const p of readPrompts(dir, profile)) add(`prompts/${p.name}`, `${FULL}/${p.name}`, 'evergreen');
    // the template's Semgrep rules are the program half of the standards: they follow the library in a project that has them (R320)
    if (fs.existsSync(path.join(repo, '.semgrep'))) add(`templates/${profile}/.semgrep`, '.semgrep', 'evergreen');
  }
  return out;
}

// The values the project gave the open values {{name}} of a library file (ask-at-birth), when its copy is that file with them filled; null
// when the project edited it otherwise.
function fillsOf(tpl, text) {
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); const seen = []; let src = '', last = 0;
  for (const m of tpl.matchAll(OPEN_VALUE)) { src += esc(tpl.slice(last, m.index)) + (seen.includes(m[1]) ? `\\k<${m[1]}>` : `(?<${m[1]}>[\\s\\S]*?)`); seen.push(m[1]); last = m.index + m[0].length; }
  const r = new RegExp(`^${src}${esc(tpl.slice(last))}$`).exec(text); return r ? { ...r.groups } : null;
}
// The rows of a rules table (| Id | Zone | Rule | Checked by | Prevents |): [{ id, zone, rule, checked }]. A row whose Checked by says "fixes what
// exists" asks for older code to be brought in line (R320); one checked by a "program" starts from a baseline.
const rowsOf = t => [...(t || '').matchAll(/^\|\s*([A-Za-z][\w.-]*)\s*\|\s*([a-z]+)\s*\|\s*(.*?)\s*\|\s*(.*?)\s*\|/gm)].map(m => ({ id: m[1], zone: m[2], rule: m[3], checked: m[4] }));
const titleOf = (text, rel) => /^# (.+)$/m.exec(text || '')?.[1].trim() || path.basename(rel);

// What moving from the pinned version to `target` changes in what the project follows: { name, from, to, commit, changes: [{ rel, kind:
// added|changed|removed, title, drift (the project edited its copy), text (what the file becomes, null when removed) }], rules: the must rules whose
// id no followed file had or whose text differs from the project's copy of that id (reworded) or that the project's copy had in another zone (promoted), [{ id, rel, rule, reworded, promoted, fixes, program }] }.
export function libraryDifference(repo, pin, target) {
  if (!pin) throw new Error('this project was not born from a library (docs/standards/ORIGIN.md names none), so there is nothing to update');
  if (!pin.version) throw new Error(`the project was born from the library ${pin.library} with no version, so there is no pinned version to compare with; nothing to update`);
  const lib = v => ({ source: pin.library, shown: pin.library, local: pin.local, version: v });
  const was = fetchLibrary(lib(pin.version)); let now;
  try {
    now = fetchLibrary(lib(target));
    const a = followed(was.dir, pin.profile, repo), b = followed(now.dir, pin.profile, repo); const changes = [], rules = [];
    // the library is read with the line endings it committed; the project's copy may have Windows' (core.autocrlf), and that is no edit
    const known = new Map([...a.values()].flatMap(f => rowsOf(fs.readFileSync(f, 'utf8')).map(r => [r.id, r])));
    for (const rel of [...new Set([...a.keys(), ...b.keys()])].sort()) {
      const p = a.has(rel) ? fs.readFileSync(a.get(rel), 'utf8') : null, l = b.has(rel) ? fs.readFileSync(b.get(rel), 'utf8') : null; if (p === l) continue;
      const have = readText(path.join(repo, rel))?.replace(/\r\n/g, '\n') ?? null; const vals = p == null ? (have == null || have === l ? {} : null) : have == null ? null : fillsOf(p, have);
      changes.push({ rel, kind: p == null ? 'added' : l == null ? 'removed' : 'changed', title: titleOf(l ?? p, rel), drift: !vals, text: l == null ? null : l.replace(OPEN_VALUE, (m, n) => vals?.[n] ?? m) });
      for (const r of rel.endsWith('.md') ? rowsOf(l) : []) if (r.zone === 'must' && (!known.has(r.id) || known.get(r.id).rule !== r.rule || known.get(r.id).zone !== 'must')) rules.push({ id: r.id, rel, rule: r.rule, reworded: known.has(r.id) && known.get(r.id).rule !== r.rule, promoted: known.has(r.id) && known.get(r.id).rule === r.rule, fixes: /fixes what exists/i.test(r.checked), program: /\bprogram\b/i.test(r.checked) });
    }
    return { name: readProfiles(now.dir).name || path.basename(pin.library).replace(/\.git$/, ''), from: pin.version, to: target, commit: now.commit, changes, rules };
  } finally { was.cleanup(); now?.cleanup(); }
}

// The notice for the digest and the board: { library, pinned, latest, changes } when the library has a version newer than the pin (and the owner
// did not decide to stay away from it); { library, unreadable, said, ...those } when the last try could not read it for a reason other than having no internet
// (offline, it says nothing of it); else null. The library is asked at most once a day, again within an hour after a try that failed (the answer kept in
// .buddy/library-check.json, never in git); a failed try never drops what was known. `ask` (the panels' button) asks now whatever the day's answer. With
// `later`, nothing is asked here: it is called to start the check elsewhere and what is already known is answered (keep-board-from-waiting).
const libraryAnswer = repo => { try { return JSON.parse(fs.readFileSync(path.join(buddyDir(repo), 'library-check.json'), 'utf8')); } catch { return null; /* not asked yet */ } };
const answers = (c, pin) => !!c && c.library === pin.library && c.pinned === pin.version;
const due = (c, now) => !(c && Math.abs(Date.parse(now) - Date.parse(c.checked)) < (c.failed || c.unreadable ? 36e5 : 864e5));
const keep = (repo, name, c) => { if (isGitRepo(repo)) { ensureBuddyDir(repo); writeAtomic(path.join(buddyDir(repo), name), JSON.stringify(c, null, 1) + '\n'); } };
export function libraryNews(repo, now = new Date().toISOString(), newest = newestTag, ask = false, later = null) {
  const pin = readPin(repo); if (!pin?.version) return null;
  let c = libraryAnswer(repo); const same = answers(c, pin);
  if (ask || !same || due(c, now)) {
    if (later) later();
    else {
      const known = same ? { latest: c.latest, changes: c.changes } : { latest: null, changes: [] };
      c = { checked: now, library: pin.library, pinned: pin.version, latest: null, changes: [] };
      try {
        const latest = newest(pin);
        if (latest && isNewer(latest, pin.version)) c = { ...c, latest, changes: latest === known.latest ? known.changes : libraryDifference(repo, pin, latest).changes.map(({ text, ...x }) => x) };
      } catch (e) { const said = e.git ?? e.message, why = unreadable(said); c = { ...c, ...known, failed: true, ...(why ? { unreadable: why, said } : {}) }; }
      keep(repo, 'library-check.json', c);
    }
  }
  if (!answers(c, pin)) return null;
  const known = c.latest && c.latest !== pin.stayed ? { library: pin.library, pinned: c.pinned, latest: c.latest, changes: c.changes } : null;
  return c.unreadable ? { ...known, library: pin.library, unreadable: c.unreadable, said: c.said } : known;
}

// The library the project follows, for the panels: { name, version, newer, checked, failed }, or null without one. A fact and not an alarm: `newer` is null when nothing newer is known,
// which also covers no internet, so nobody may say "up to date" from it; it is null too for the version the owner chose to stay away from (`news`: libraryNews' answer).
// `checked` is when the library was last asked (null: never) and `failed` that it gave no answer then, so whoever presses the button sees what came of it;
// `checking` (only when true) that a check is under way.
export function libraryFollowed(repo, news, checking = false) {
  const pin = readPin(repo); if (!pin?.version) return null;
  const c = libraryAnswer(repo), a = answers(c, pin) ? c : null;
  return { name: path.basename(pin.library.replace(/[\\/]+$/, '')).replace(/\.git$/, ''), version: pin.version, newer: news?.latest ?? null, checked: a?.checked ?? null, failed: !!(a?.failed || a?.unreadable), ...(checking ? { checking: true } : {}) };
}

// Whether the Buddy that runs is behind the latest published release (stop-delivering-a-change-whose-check-saw, AC4): { running, latest }, or null when it is
// not behind or no answer was ever had (no internet: silent). Asked of the public repository's tags at most once a day, kept in .buddy/buddy-check.json.
export const BUDDY_REPO = 'https://github.com/teban1812/buddy';
export const buddyNews = (repo, ...a) => buddyBehind(buddyVersions(repo, ...a), installedBuddy(repo));
// What the board and the digest say of it: { running, latest } when there is a newer one to install, { running, installed } when the newest known is already installed
// for the project and only this session, open since before the update, still runs the old one; null when there is nothing to do.
export function buddyBehind(v, installed) {
  if (installed && isNewer(installed, v.running) && !(v.latest && isNewer(v.latest, installed))) return { running: v.running, installed };
  return v.newer ? { running: v.running, latest: v.latest } : null;
}
// The Buddy Claude Code has installed for a project, from its record (plugins/installed_plugins.json): of the project's folder or the nearest one above, else of the
// whole machine. null when this program does not run from Claude Code's plugin cache (this repository, Antigravity) or the record does not say.
export function installedBuddy(repo, root = fileURLToPath(new URL('..', import.meta.url))) {
  const market = path.dirname(path.dirname(path.resolve(root))), plugins = path.dirname(path.dirname(market));
  if (path.basename(path.dirname(market)) !== 'cache') return null;
  const real = d => { try { d = fs.realpathSync.native(d); } catch { /* as it is written */ } return process.platform === 'win32' ? d.toLowerCase() : d; };
  try {
    const here = real(path.resolve(repo));
    const near = r => { if (!r.projectPath) return 0; const d = real(r.projectPath); return here === d || here.startsWith(d.endsWith(path.sep) ? d : d + path.sep) ? d.length : -1; };
    const mine = JSON.parse(fs.readFileSync(path.join(plugins, 'installed_plugins.json'), 'utf8')).plugins[`buddy@${path.basename(market)}`].map(r => ({ near: near(r), version: String(r.version) })).filter(r => r.near >= 0);
    return mine.sort((a, b) => b.near - a.near || (isNewer(a.version, b.version) ? -1 : 1))[0]?.version ?? null;
  } catch { return null; }
}
// The same, whole, for the panels: { running, latest, newer, panel_latest, checked, failed }. `ask` (their button) asks now whatever the day's answer. A failed try keeps what
// was known and is made again within an hour. With `later`, as in libraryNews, nothing is asked here; `checked` is null when it was never asked.
export function buddyVersions(repo, running, now = new Date().toISOString(), newest = () => newestTags({ library: BUDDY_REPO, local: false }), ask = false, later = null) {
  let c = null; try { c = JSON.parse(fs.readFileSync(path.join(buddyDir(repo), 'buddy-check.json'), 'utf8')); } catch { /* not asked yet */ }
  if (ask || due(c, now)) {
    if (later) later();
    else {
      c = { checked: now, latest: c?.latest ?? null, panelLatest: c?.panelLatest ?? null };
      try {
        const got = newest();
        if (got && typeof got === 'object') { c.latest = got.latest ?? null; c.panelLatest = got.panelLatest ?? null; } else c.latest = got ?? null;
      } catch { c.failed = true; /* offline or unreachable: asked again in an hour, or by the button */ }
      keep(repo, 'buddy-check.json', c);
    }
  }
  return { running, latest: c?.latest?.replace(/^v/, '') ?? null, newer: !!c?.latest && isNewer(c.latest, running), panel_latest: c?.panelLatest?.replace(/^v/, '') ?? null, checked: c?.checked ?? null, failed: !!c && (!!c.failed || !c.latest) };
}

// The difference git shows between the project's file and what it would become.
function fileDiff(repo, x) {
  const t = fs.mkdtempSync(path.join(os.tmpdir(), 'buddy-update-')); const was = path.join(t, 'was'), will = path.join(t, 'will');
  fs.writeFileSync(was, readText(path.join(repo, x.rel)) ?? ''); fs.writeFileSync(will, x.text ?? '');
  const r = spawnSync('git', ['diff', '--no-index', '--no-color', '-U2', '--', was, will], { encoding: 'utf8' }); fs.rmSync(t, { recursive: true, force: true });
  const lines = (r.stdout || '').split('\n'); const at = lines.findIndex(l => l.startsWith('@@'));
  return at < 0 ? [] : lines.slice(at).filter(Boolean).map(l => `    ${l}`);
}

const BASELINE = '.semgrep-baseline';
const quote = s => `'${s.replace(/'/g, "'\\''")}'`;
const ruleLines = rules => (rules.length ? [`New or reworded must rules, binding the code written from the move on (older code not touched treats them as aspirational):`, ...rules.map(r => `  - ${r.id} (${r.rel})${r.reworded ? ' reworded' : r.promoted ? ' promoted' : ''}: ${r.rule}`)] : []);
// What a move does with the new must rules it takes (R320): the line for ORIGIN.md, the baseline for Semgrep, the change proposed for each rule
// marked "fixes what exists" (shown, never created without the owner) and what to tell the owner.
function arrival(repo, d, rules, date, files) {
  if (!rules.length) return { note: '', out: [], adr: [] };
  const ids = rules.map(r => r.id).join(', '); const base = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).stdout?.trim() || 'none';
  const out = [`New or reworded must rules: ${ids}. They bind the code written from this move on; older code not touched treats them as aspirational.`];
  // Only a rule whose id is new to the project moves the baseline: a reworded or promoted one is recorded as arriving, but moving it would turn the code written since the first move into known debt.
  if (rules.some(r => r.program && !r.reworded && !r.promoted) && fs.existsSync(path.join(repo, '.semgrep')) && base !== 'none') {
    fs.writeFileSync(path.join(repo, BASELINE), `${base}\n# The commit before the move to ${d.to}: the scan passes this to Semgrep's --baseline-commit, so findings already there are known debt and only new ones fail. Delete this file once the older code is in line.\n`);
    files.push(BASELINE); out.push(`Baseline: ${BASELINE} names ${base}, the commit before the move; Semgrep fails only on findings not already there (delete the file to check everything again). For the personal-data scan, its allowlist is the baseline.`);
  }
  for (const r of rules.filter(x => x.fixes)) out.push(`${r.id} fixes what exists: proposed, not created, for the owner to rank. With his yes: buddy start ${quote(`Bring the older code in line with ${r.id}`)} --request ${quote(`Version ${d.to} of the library ${d.name} brought the must rule ${r.id} (${r.rel}), marked fixes what exists: ${r.rule} Bring the code written before it in line, then delete ${BASELINE} if it is there.`)}`);
  return { out, adr: [`- New or reworded must rules ${ids}: they bind the code written from this move on${base === 'none' ? '' : `; ${base} is the last commit before them`}.`],
    note: `- Rules arriving with \`${d.to}\` on ${date}: ${ids}; they bind the code written from this move on; older code is that of \`${base}\` and before\n` };
}

const target = (pin, version) => {
  if (!pin?.version) return null;
  const v = version || newestTag(pin, 120000);   // the owner asked and waits: a slow host gets its time
  if (!v || v === pin.version || (!version && !isNewer(v, pin.version))) return null;
  return v;
};

// buddy library update: the difference, the move (--apply) or the decision to stay (--stay); both need --by owner and are committed at once.
export function libraryUpdate(repo, { version = null, apply = false, stay = false, by = null, force = [], why = null, now = new Date().toISOString() } = {}) {
  const pin = readPin(repo);
  if ((apply || stay) && by !== 'owner') throw new Error(`only the Product Owner decides to ${stay ? 'stay' : 'move'}: after his yes, add --by owner`);
  const to = target(pin, version);
  if (!to) { if (!pin?.version) libraryDifference(repo, pin, null); return `The project follows ${pin.version} of the library ${pin.library}, its latest version: nothing to update.`; }
  const d = libraryDifference(repo, pin, to); const head = `From ${d.from} to ${d.to} of the library ${d.name} (${pin.library})`;
  const listed = d.changes.map(changeLine);
  if (!apply && !stay) {
    return [`${head}, only what the project follows:`, ...(d.changes.length ? d.changes.flatMap(x => [`  - ${changeLine(x)}`, ...fileDiff(repo, x)]) : ['  nothing the project follows changed: only what is born with the project']), ...ruleLines(d.rules),
      'Never changed: the base application, the files born with the project, its answers, its decisions and its changes, accepted or not.', '',
      `After the owner's yes: buddy library update${version ? ` --version ${to}` : ''} --apply --by owner. To stay at ${d.from}: buddy library update${version ? ` --version ${to}` : ''} --stay --by owner [--why "<reason>"].`].join('\n');
  }
  const bad = force.filter(f => !d.changes.some(x => x.rel === f && x.drift)); if (bad.length) throw new Error(`${bad.join(', ')} is not a file the project edited that this version changes; --force-file takes the library's version of one of: ${d.changes.filter(x => x.drift).map(x => x.rel).join(', ') || 'none'}`);
  const origin = path.join(repo, ORIGIN); let note = readText(origin).replace(/^- Stayed at .*\n/gm, ''); const files = [];
  const date = today(now); const lib = `the library ${d.name}`;
  let adr, arrived = [];
  if (stay) {
    adr = decideV0({ title: `Stay at version ${d.from} of ${lib}`, requested_by: 'the Product Owner', decided_by: 'human',
      context: `${lib} published version ${d.to}; the project follows ${d.from}. What it would change in what the project follows:\n${listed.map(l => `- ${l}`).join('\n') || '- nothing the project follows'}`,
      options: `- Move to version ${d.to}\n- Stay at version ${d.from}`, outcome: `stay at version ${d.from} rather than move to version ${d.to}`, reason: why || 'the owner chose it after seeing the difference',
      built: 'built', where: ORIGIN, rules: [{ text: `The project keeps following version ${d.from} of ${lib}`, origin: 'human' }] }, repo, { date });
    note = note.replace(/^(- Commit: .*\n)/m, `$1- Stayed at \`${d.from}\` rather than \`${d.to}\` on ${date} (${adr.id})\n`);
  } else {
    const kept = d.changes.filter(x => x.drift && !force.includes(x.rel)), taken = d.changes.filter(x => !kept.includes(x));
    for (const x of taken) {
      const f = path.join(repo, x.rel); files.push(x.rel);
      if (x.text == null) fs.rmSync(f, { force: true }); else { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, x.text); }
    }
    const got = arrival(repo, d, d.rules.filter(r => taken.some(x => x.rel === r.rel)), date, files); arrived = got.out;
    const prompts = taken.filter(x => x.text != null && x.rel.startsWith(`${FULL}/`)).map(x => x.rel); if (prompts.length) files.push(recordFiles(repo, prompts));
    adr = decideV0({ title: `Move to version ${d.to} of ${lib}`, requested_by: 'the Product Owner', decided_by: 'human',
      context: `${lib} published version ${d.to}; the project followed ${d.from}.`, options: `- Move to version ${d.to}\n- Stay at version ${d.from}`,
      outcome: `move from version ${d.from} to version ${d.to}`, reason: why || 'the owner said yes after seeing the difference',
      consequences: [...taken.map(x => `- ${x.title} (${x.rel}) ${x.kind}${x.drift ? ', the project\'s edit replaced by the library\'s version' : ''}.`),
        ...kept.map(x => `- ${x.title} (${x.rel}) kept as the project edited it, not as version ${d.to} has it.`), ...got.adr,
        '- The base application, the files born with the project, its answers, its decisions and its changes are untouched.'].join('\n'),
      built: 'built', where: ORIGIN, rules: [{ text: `The project follows version ${d.to} of ${lib}`, origin: 'human' }] }, repo, { date });
    note = note.replace(/^- Version requested: .*$/m, `- Version requested: \`${d.to}\``).replace(/^- Commit: .*$/m, `- Commit: \`${d.commit}\``)
      .replace(/^(- Commit: .*\n)/m, `$1- Moved from \`${d.from}\` to \`${d.to}\` on ${date} (${adr.id})\n${got.note}`);
  }
  fs.writeFileSync(origin, note);
  const c = commitApproval(repo, [...files, ORIGIN, adr.file], `${stay ? 'stay at' : 'move to'} library version ${stay ? d.from : d.to}`);
  return [stay ? `Stayed at ${d.from} of ${lib}, rather than ${d.to}: recorded in ${adr.file}.` : `Moved from ${d.from} to ${d.to} of ${lib}: ${d.changes.filter(x => !x.drift || force.includes(x.rel)).length} file(s) updated, the pin in ${ORIGIN}, the decision in ${adr.file}.`,
    ...d.changes.filter(x => x.drift && !force.includes(x.rel) && !stay).map(x => `Kept as the project edited it: ${x.rel}.`), ...arrived, approvalNote(c)].filter(Boolean).join('\n');
}
