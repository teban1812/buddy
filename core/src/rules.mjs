// The rules a change is held to (define-ready-and-done-per-library, R361, D-2026-12-02-1f99): every row of a table of docs/standards/ whose header has
// Id and Rule, read by its columns (Zone or Level, Rule, Scope, Applies when, Checked by), so a library adds a column without breaking older tables.
// A library's Definition of Ready and Definition of Done are two such tables (definition-of-ready.md, definition-of-done.md), each item for a change or a milestone.
// When a rule applies comes from a list fixed in Buddy (A2): always, paths: <glob>, ..., kind: <kind>, ..., screens, migrations; several, separated by ";",
// apply when any holds. A rule without the column applies always, as before; a word Buddy does not know is warned of and applies always.
import fs from 'node:fs';
import path from 'node:path';
import { parseDocument } from './frontmatter.mjs';
import { suiteGreen, FULL_TESTS } from './evidence.mjs';
import { inputs as recordInputs } from './index.mjs';
import { validateCommand } from './proc.mjs';

export const WHEN = ['always', 'paths', 'kind', 'screens', 'migrations'];
export const CAP = 7;   // a definition longer than this, for one scope, is warned of: checklists that work are short
const defOf = f => (/definition-of-ready\.md$/.test(f) ? 'ready' : /definition-of-done\.md$/.test(f) ? 'done' : null);
const who = t => ['program', 'reviewer', 'owner'].filter(w => new RegExp(`\\b${w}\\b`, 'i').test(t));
// An item Buddy checks himself (fix-what-the-trial-found, AC1): one part of its `Checked by` begins with Buddy ("Buddy, while the change refines") and none names the owner.
const selfChecked = t => !who(t).includes('owner') && String(t).split(';').some(p => /^\s*buddy\b/i.test(p));
const cells = l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());

export function readRules(repo) {
  const out = [];
  const parse = file => { let head;   // undefined before a table's header, false inside a table that is not of rules
    for (const l of fs.readFileSync(path.join(repo, file), 'utf8').split(/\r?\n/)) {
      if (!l.startsWith('|')) { head = undefined; continue; }
      const c = cells(l); if (head === undefined) { const h = c.map(x => x.toLowerCase()); head = h.includes('id') && h.includes('rule') ? h : false; continue; }
      if (!head || /^:?-+:?$/.test(c[0])) continue;
      const at = k => c[head.indexOf(k)] ?? '';
      out.push({ id: at('id'), zone: (at('zone') || at('level')).toLowerCase(), text: at('rule'), file, def: defOf(file), scope: at('scope').toLowerCase() || 'change', when: at('applies when') || 'always', by: who(at('checked by')), ...(selfChecked(at('checked by')) ? { buddy: true } : {}), ...(at('evidence') ? { evidence: at('evidence').toLowerCase() } : {}) });
    } };
  const walk = d => { let es = []; try { es = fs.readdirSync(path.join(repo, d), { withFileTypes: true }); } catch { return; }
    for (const e of es.sort((a, b) => a.name.localeCompare(b.name))) { const rel = `${d}/${e.name}`; if (e.isDirectory()) walk(rel); else if (e.name.endsWith('.md')) parse(rel); } };
  walk('docs/standards'); return out;
}

const glob = g => new RegExp(`^${g.split(/(\*\*\/|\*\*|\*)/).map(p => (p === '**/' ? '(?:.*/)?' : p === '**' ? '.*' : p === '*' ? '[^/]*' : p.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))).join('')}$`);
const MIGRATION = f => /(^|\/)migrations?\//i.test(f) || /\.sql$/i.test(f);
const SCREEN = f => /\.(html?|[jt]sx|vue|svelte|css)$/i.test(f) && !/\.(test|spec)\./i.test(f);
const parts = when => String(when).split(';').map(p => { const [w, v = ''] = p.split(/:(.*)/s); return { w: w.trim().toLowerCase(), v: v.split(',').map(x => x.trim()).filter(Boolean) }; }).filter(p => p.w);

// Whether a rule applies to what a change touches: { kind, screens (of the prototype), files (touched), final (the check: the files are all of them) }.
// Before the check a path, a migration or a screen not touched yet may still be: null, "applies if you touch it".
export function applies(when, t) {
  let maybe = false;
  for (const { w, v } of parts(when).length ? parts(when) : [{ w: 'always', v: [] }]) {
    if (w === 'always' || !WHEN.includes(w)) return true;
    const files = t.files || [];
    if (w === 'kind' ? v.includes(t.kind) : w === 'screens' ? (t.screens || []).length || files.some(SCREEN) : w === 'migrations' ? files.some(MIGRATION) : files.some(f => v.some(g => glob(g).test(f)))) return true;
    if (w !== 'kind' && !t.final) maybe = true;
  }
  return maybe ? null : false;
}

// The departures the owner recorded (R312): an accepted ADR that names "<file>: <rule id>", taken for this change or for none. Map "<file>: <id>" -> ADR id.
export function departedFor(repo, id) {
  const dir = path.join(repo, 'docs', 'decisions'); const m = new Map(); let fsx = [];
  try { fsx = fs.readdirSync(dir).filter(f => f.endsWith('.md')); } catch { return m; }
  for (const f of fsx) { const d = parseDocument(fs.readFileSync(path.join(dir, f), 'utf8')).data || {};
    if (d.status === 'accepted' && (!d.slice || d.slice === id)) for (const x of d.departs || []) m.set(String(x), d.id); }
  return m;
}

// What a change is held to at the hand-over or at the check (AC2): the `must` rules of the standards and the items of the Definition of Done of its scope that
// apply, the check's pick from the files really touched (`final`) winning. { rules, maybe (apply if touched), departed: [{ ...rule, adr }] }
export function pick(repo, data, { files = [], final = false, milestone = false } = {}) {
  const gone = departedFor(repo, data.id); const t = { kind: data.kind, screens: data.screens, files, final }; const out = { rules: [], maybe: [], departed: [] };
  for (const r of readRules(repo)) {
    if (r.def === 'ready' || (r.def ? r.scope !== (milestone ? 'milestone' : 'change') : r.zone !== 'must')) continue;
    const a = applies(r.when, t); if (a === false) continue;
    const adr = gone.get(`${r.file}: ${r.id}`); (adr ? out.departed : a ? out.rules : out.maybe).push(adr ? { ...r, adr } : r);
  }
  return out;
}

// The Definition of Ready of a change or a milestone before it is made ready (AC3): what applies and is not met. An item a program checks is Buddy's own ready
// rule, already passed; any other is met when the owner confirmed it, or Buddy checked it himself (`met`), or the owner departed from it. Mandatory (`must`) items block, the rest warn.
export const metIds = list => (list || []).map(m => (typeof m === 'string' ? m : m.id));
export function readyMissing(repo, data, { milestone = false, met = [] } = {}) {
  const gone = departedFor(repo, data.id); met = metIds(met); const t = { kind: data.kind, screens: data.screens, files: [], final: true };
  return readRules(repo).filter(r => r.def === 'ready' && r.scope === (milestone ? 'milestone' : 'change') && applies(r.when, t)
    && !(r.by.length && r.by.every(b => b === 'program')) && !met.includes(r.id) && !gone.has(`${r.file}: ${r.id}`));
}

// What Buddy warns a library of (AC1): a definition past CAP items for one scope, a scope or a condition of when it applies he does not know.
export function definitionWarnings(rules) {
  const w = []; const defs = rules.filter(r => r.def);
  for (const d of ['ready', 'done']) for (const s of ['change', 'milestone']) { const n = defs.filter(r => r.def === d && r.scope === s).length;
    if (n > CAP) w.push(`the Definition of ${d === 'ready' ? 'Ready' : 'Done'} has ${n} items for a ${s}: keep it to ${CAP} or fewer, the ones that really prevent a problem`); }
  for (const r of defs.filter(r => !['change', 'milestone'].includes(r.scope))) w.push(`${r.file}: ${r.id} has the scope "${r.scope}": a change or a milestone`);
  for (const r of defs.filter(r => r.evidence && !EVIDENCE.includes(r.evidence))) w.push(`${r.file}: ${r.id} is filled from "${r.evidence}", which Buddy does not read (${EVIDENCE.join(', ')}): it is filled by the owner's word`);
  for (const r of rules) for (const p of parts(r.when).filter(p => !WHEN.includes(p.w))) w.push(`${r.file}: ${r.id} applies when "${p.w}", which Buddy does not know (${WHEN.join(', ')}): it applies always`);
  return w;
}

// Who answers for each rule that applies (AC4): the reviewer for each one it names or that names nobody, a program alone for the rest it names, the owner for what only he checks.
export const routed = rs => ({ reviewer: rs.filter(r => !r.by.length || r.by.includes('reviewer')), program: rs.filter(r => r.by.includes('program') && !r.by.includes('reviewer')), owner: rs.filter(r => r.by.length && r.by.every(b => b === 'owner')) });
export const ruleLine = r => `  ${r.id}  ${r.text}  (${r.file}${r.when !== 'always' ? `; applies when ${r.when}` : ''}${r.by.length ? `; checked by ${r.by.join(', ')}` : ''})`;

// A milestone's verification (record-milestone-verification-items, R362): the items of the Definition of Done for a milestone that apply become its named items,
// kept in its record when it is planned (an open milestone planned before reads them from the definition). Each is filled from the evidence that already exists,
// named in the item's `Evidence` column: `suite` (the whole suite green on the code as it is now), `qa` (a QA report of one of its changes), `uat` (the client's
// sign-off, docs/review/<milestone>/uat-sign-off.md); any other, and an item none of these fills, by the owner's word (buddy milestone verify). No evidence: open.
export const EVIDENCE = ['suite', 'qa', 'uat'];
const ms = { kind: 'milestone', files: [], final: true };
export const verificationItems = (repo, m) => m.data.verification ?? (['accepted', 'abandoned'].includes(m.data.status) ? []
  : readRules(repo).filter(r => r.def === 'done' && r.scope === 'milestone' && applies(r.when, ms)).map(r => ({ id: r.id, text: r.text, file: r.file, zone: r.zone, ...(r.evidence ? { evidence: r.evidence } : {}) })));
// The client's decision in the sign-off, a fixed value Buddy writes from the owner's word and the owner confirms (D-2026-12-10-0f51): a line
// `Client decision: approved` or `Client decision: rejected`; the free text after it (who, when, why, in any language) is shown, never read for its meaning.
const decisionOf = t => { const m = /^[\s>*-]*\**client decision\**\s*:\s*\**\s*(approved|rejected)\b\**[\s:;,.-]*(.*)$/im.exec(t); return m ? { value: m[1].toLowerCase(), text: m[2].trim() } : null; };
const lastDate = (t, f) => [...t.matchAll(/\b\d{4}-\d{2}-\d{2}\b/g)].pop()?.[0] ?? fs.statSync(f).mtime.toISOString().slice(0, 10);
const suiteNow = (repo, now, quick) => suiteGreen(repo, recordInputs(repo).evidence, { need: FULL_TESTS, now, quick });
// The suite's state for what shows several milestones at once (the board): asked at most once, and only if a milestone needs it.
export const suiteOnce = (repo, now) => { let g; return () => (g ??= suiteNow(repo, now, true)); };
function filledFrom(repo, m, how, now, suite) {
  const rel = f => path.relative(repo, f).split(path.sep).join('/');
  if (how === 'suite' && !validateCommand(repo)) return { who: 'a program', at: now.toISOString().slice(0, 10), result: 'the project has no test suite: nothing to run, as at acceptance', where: 'package.json', ok: true };
  // A run from before the milestone was planned never fills it (trial 3): its work did not exist yet.
  if (how === 'suite') { const g = suite(); return g.ok && !(Date.parse(g.when) < Date.parse(m.data.created)) ? { who: 'a program (buddy suite)', result: 'the whole suite passed on the code as it is now', where: g.from, ok: true, at: g.when ?? 'unknown' } : null; }
  if (how === 'uat') { const f = path.join(repo, 'docs', 'review', m.data.id, 'uat-sign-off.md'); if (!fs.existsSync(f)) return null;
    const t = fs.readFileSync(f, 'utf8'); const c = decisionOf(t);
    return { who: 'the client, by your word', at: lastDate(c?.text || t, f), result: c ? `${c.value}${c.text ? `: ${c.text}` : ''}` : 'the client\'s decision is not recorded as approved or rejected: Buddy asks the owner', where: rel(f), ok: c?.value === 'approved', ...(c ? {} : { decided: false }) }; }
  if (how !== 'qa') return null;
  const dir = path.join(path.dirname(path.resolve(repo, m.file)), 'changes'); let fsx = [];
  try { fsx = fs.readdirSync(dir).map(c => path.join(dir, c, 'qa', 'report.md')).filter(f => fs.existsSync(f)); } catch { return null; }
  if (!fsx.length) return null; const texts = fsx.map(f => fs.readFileSync(f, 'utf8')); const n = texts.reduce((k, t) => k + t.split(/^### \[/m).slice(1).filter(b => !/^Note\]/i.test(b)).length, 0);
  return { who: 'the QA audit', at: texts.map((t, i) => lastDate(t, fsx[i])).sort().pop(), result: `${fsx.length} report${fsx.length === 1 ? '' : 's'}, ${n} problem${n === 1 ? '' : 's'} found`, where: fsx.map(rel).join(', '), ok: true };
}
// Each item with what fills it (`filled`: who, at, result, where, ok), `done` when it is met and `adr` when the owner departed from it. m: { file, data } of the milestone.
export function verificationOf(repo, m, { now = new Date(), suite = () => suiteNow(repo, now) } = {}) {
  const gone = departedFor(repo, m.data.id);
  return verificationItems(repo, m).map(i => { const f = i.filled ?? filledFrom(repo, m, i.evidence, now, suite); return { ...i, ...(f ? { filled: f } : {}), done: !!f?.ok, adr: gone.get(`${i.file}: ${i.id}`) ?? null }; });
}
// The mandatory items still open, which stop the milestone's acceptance; and the card's lines.
export const verificationBlocks = items => items.filter(i => i.zone === 'must' && !i.done && !i.adr);
export const verificationText = items => `${items.filter(i => i.done).length} of ${items.length} done`;
export const verificationLines = items => (!items.length ? [] : [`Its verification (${verificationText(items)}):`, ...items.flatMap(i => [
  `  ${i.id}  ${i.done ? 'done' : i.adr ? `open, you departed from it [${i.adr}]` : i.filled && i.filled.decided !== false ? 'NOT MET' : 'OPEN'}${i.zone === 'must' ? ', mandatory' : ''}  ${i.text}`,
  ...(i.filled ? [`        ${i.filled.who}, ${String(i.filled.at ?? '').slice(0, 10)}: ${i.filled.result}; evidence: ${i.filled.where}`] : [])]), '']);
