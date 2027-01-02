// The checkpoint evidence a change folder keeps (R87, R88), read for what waits for the owner and for the feature's accept card (R83).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { git, copyIndex, hasNpmScript, validateCommand } from './proc.mjs';

// The fingerprint of the code (R71, R75): the files of the work as they are, committed or not, without Buddy's records and the documents
// (everything under docs/ and every *.md, but for the ones the project lists, testedDocs; .git/ is never in the index). Recording an acceptance, an answer or a document leaves it as it was.
// `env` names the index to read (GIT_INDEX_FILE): the checkpoint's temporary one, where the whole working tree is already added.
export const CODE_PATHS = ['.', ':!docs', ':!*.md'];
// The documents a project's tests read, which it lists beside its parts: `"buddy": { "testedDocs": ["docs/inputs/template.xlsx", "docs/themes/"] }` (R385). They
// count as code here and in every part; Buddy's own records never do, since they change at every check. `lines` are git's of each file listed, `problems` what
// of the list cannot be used, and the documents named in a part or in `shared`, where they do not count.
const RECORDS = 'docs/buddy/', isDocument = f => /^docs(\/|$)/.test(f) || /\.md$/i.test(f);
export function testedDocs(repo, env) {
  let b; try { b = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8')).buddy; } catch { return { lines: [], problems: [] }; }
  const list = b?.testedDocs ?? []; const lines = new Set(), problems = [];
  if (!Array.isArray(list) || !list.every(x => typeof x === 'string' && x)) problems.push('buddy.testedDocs in package.json is not a list of files and folders, so no document counts as code');
  else for (const x of list) {
    const found = x.startsWith(RECORDS) ? [] : git(['--literal-pathspecs', 'ls-files', '-s', '-z', '--', x], repo, { env }).split('\0').filter(l => l && !l.slice(l.indexOf('\t') + 1).startsWith(RECORDS));
    if (found.length) found.forEach(l => lines.add(l)); else problems.push(`buddy.testedDocs in package.json lists ${x}, ${x.startsWith(RECORDS) ? "which is one of Buddy's own records" : 'which does not exist'}: it does not count`);
  }
  const listed = x => Array.isArray(list) && list.some(y => x === y || (typeof y === 'string' && y.endsWith('/') && x.startsWith(y)));
  const named = [...(Array.isArray(b?.shared) ? b.shared : []), ...Object.values(b?.parts ?? {}).flatMap(p => (Array.isArray(p?.files) ? p.files : []))];
  for (const x of new Set(named)) if (typeof x === 'string' && isDocument(x) && !listed(x)) problems.push(`${x} is a document, and in buddy.parts or buddy.shared it does not count: list it in buddy.testedDocs`);
  return { lines: [...lines].sort(), problems };
}
// Staging the tree is slow: it is read only when a first look, at the files git already has, finds something to say.
export const testedDocsNotes = repo => (testedDocs(repo).problems.length ? withTreeNow(repo, env => testedDocs(repo, env)).problems : []).map(p => `NOTE: ${p}`);
export const codeHashOf = (repo, env) => crypto.createHash('sha256').update(git(['-c', 'core.quotePath=false', 'ls-files', '-s', '--', ...CODE_PATHS], repo, { env }) + testedDocs(repo, env).lines.join('\0')).digest('hex').slice(0, 16);
// The working tree now, read through a temporary copy of the index: untracked files count, nothing is staged. `fn` gets the env naming it.
function withTreeNow(repo, fn, how) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'buddy-ch-')); const index = path.join(tmp, 'index');
  try {
    copyIndex(repo, index, how);
    git(['add', '-A'], repo, { env: { GIT_INDEX_FILE: index } });
    return fn({ GIT_INDEX_FILE: index });
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
export const codeHash = (repo, how) => withTreeNow(repo, env => codeHashOf(repo, env), how);

// The parts a project names for its quick tests, in its package.json: `"buddy": { "parts": { "<name>": { "files": ["web/"], "run": "validate:web" } }, "shared": [...] }`.
// -> null when it names none; { why } when the declaration cannot be used (everything runs then); else { parts: [{ name, files, run }], shared, declared }.
export function testParts(repo) {
  let b; try { b = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8')).buddy; } catch { return null; }
  if (b?.parts === undefined) return null;
  const texts = l => Array.isArray(l) && l.every(x => typeof x === 'string' && x);
  const object = o => !!o && typeof o === 'object' && !Array.isArray(o);
  if (!object(b.parts) || !Object.keys(b.parts).length) return { why: 'buddy.parts in package.json names no part' };
  if (b.shared !== undefined && !texts(b.shared)) return { why: 'buddy.shared in package.json is not a list of folders and files' };
  if (!validateCommand(repo)) return { why: 'there is no validate script, which runs every part to close a milestone' };
  for (const [name, p] of Object.entries(b.parts)) {
    if (!object(p) || !texts(p.files) || !p.files.length) return { why: `the part ${name} names no files` };
    if (typeof p.run !== 'string' || !/^[a-z][a-z0-9:-]*$/.test(p.run) || !hasNpmScript(repo, p.run)) return { why: `the part ${name} runs a script package.json does not have: ${p.run ?? '(none)'}` };
  }
  return { parts: Object.entries(b.parts).map(([name, p]) => ({ name, files: p.files, run: p.run })), shared: b.shared ?? [], declared: JSON.stringify([b.parts, b.shared ?? []]) };
}
// The fingerprint of each part: the code files (as codeHash counts them) under its folders, plus those every part answers for (of no part, shared, listed in testedDocs, and the
// root package.json, which holds the scripts), and the declaration itself. One listing of git. A folder ends with `/`; anything else is one file.
// Written `code:<hex>`, as the blobs are, so that a secret scanner does not take it for a key beside a part called `auth`.
export function partCodes(repo, { parts, shared, declared }) {
  const { code, docs } = withTreeNow(repo, env => ({ code: git(['ls-files', '-s', '-z', '--', ...CODE_PATHS], repo, { env }).split('\0').filter(Boolean), docs: testedDocs(repo, env).lines }));
  const under = (file, list) => list.some(x => (x.endsWith('/') ? file.startsWith(x) : file === x));
  const hashes = parts.map(p => crypto.createHash('sha256').update(JSON.stringify([p.name, declared])));
  for (const line of docs) hashes.forEach(h => h.update(`${line}\0`));
  for (const line of code) {
    const file = line.slice(line.indexOf('\t') + 1);
    const every = file === 'package.json' || under(file, shared) || !parts.some(p => under(file, p.files));
    parts.forEach((p, i) => { if (every || under(file, p.files)) hashes[i].update(`${line}\0`); });
  }
  return Object.fromEntries(parts.map((p, i) => [p.name, `code:${hashes[i].digest('hex').slice(0, 16)}`]));
}
// Which parts need not run: those with a pass on exactly their present code (`codes`), got with the same tools, that no later failure (or pass only on the
// repeat) of that part on that code follows. A pass `buddy suite` kept is not used when the part failed on that code at any time, nor when a run of
// everything failed on the whole code (X1). -> { passes: { name: { passed_at, from, by } }, held: [names that had a pass and run again] }.
export function partPasses(repo, files, codes, code, environment = currentEnvironment()) {
  const found = files.map(f => ({ f, s: readSummary(f) })).filter(x => x.s && sameEnvironment(x.s.environment, environment));
  const wholeRed = found.some(({ s }) => !s.parts && s.code_hash === code && red(s));
  const passes = {}; const held = [];
  for (const [name, part] of Object.entries(codes)) {
    let best = null, failed = '';
    for (const { f, s } of found) {
      const p = s.parts?.[name]; if (p?.code !== part) continue;
      if (PART_RED.includes(p.result)) { const when = String(p.failed_at ?? s.when); if (when > failed) failed = when; }
      else if (p.result === 'passed' && p.passed_at && (!best || String(p.passed_at) > String(best.passed_at))) best = { passed_at: p.passed_at, from: p.from ?? path.relative(repo, f).split(path.sep).join('/'), by: p.by };
    }
    if (!best) continue;
    if (failed >= String(best.passed_at) || (best.by === 'suite' && (failed || wholeRed))) held.push(name); else passes[name] = best;
  }
  return { passes, held };
}
// What the owner reads of a run with parts: which were tested, and which were not repeated and since when they stand passed.
const PART_WORDS = { failed: ' (failed)', unstable: ' (passed only when repeated)', stopped: ' (stopped for time)', changed: ' (its code changed while it ran)' };
const PART_RED = ['failed', 'unstable'];
export function partsText(parts) {
  const all = Object.entries(parts); const tested = all.filter(([, p]) => p.ran); const kept = all.filter(([, p]) => !p.ran && p.result === 'passed');
  const never = all.filter(([, p]) => p.result === 'not run'); const utc = w => `${String(w).slice(0, 16).replace('T', ' ')} UTC`;
  const names = l => l.map(([n, p]) => `${n}${PART_WORDS[p.result] ?? ''}`).join(', ');
  const times = new Set(kept.map(([, p]) => utc(p.passed_at)));
  return [tested.length && `${tested.length === all.length ? 'All the parts were tested' : 'Tested'}: ${names(tested)}.`,
    kept.length && (times.size === 1 ? `Not repeated, unchanged since they passed (${[...times][0]}): ${names(kept)}.` : `Not repeated, unchanged since they passed: ${kept.map(([n, p]) => `${n} (${utc(p.passed_at)})`).join(', ')}.`),
    never.length && `Not run, the time ran out: ${names(never)}.`].filter(Boolean).join(' ');
}

// What an acceptance covers (R71): the files the slice's own work touched, without docs/ and *.md, each with the blob it has in the index
// `env` names (null: the file is gone). The checkpoint records them; acceptance compares them with the slice's own last commits (blobsAsOwned), so a change made
// elsewhere, or by later work on the same files, does not block it.
export const isCodeFile = f => !/^docs\//.test(f) && !/\.md$/i.test(f);
export function blobsOf(repo, files, env) {
  const out = Object.fromEntries(files.map(f => [f, null])); if (!files.length) return out;
  for (const line of git(['--literal-pathspecs', 'ls-files', '-s', '-z', '--', ...files], repo, { env }).split('\0')) { const m = line.match(/^\d+ ([0-9a-f]+) 0\t(.+)$/); if (m && m[2] in out) out[m[2]] = m[1]; }
  return out;
}
export const blobsNow = (repo, files) => withTreeNow(repo, env => blobsOf(repo, files, env));
// In the evidence each blob is written `blob:<id>`: a bare 40-hex id beside a path holding "auth" or "token" is what secret scanners
// (gitleaks' generic-api-key) take for a key, and the evidence is committed (a field pilot). Reading strips it; evidence written before has none.
export const blobsForEvidence = blobs => Object.fromEntries(Object.entries(blobs).map(([f, b]) => [f, b && `blob:${b}`]));
export const blobOfEvidence = b => (typeof b === 'string' ? b.replace(/^blob:/, '') : b);
// What acceptance compares (R144): each of `files` as of the slice's own last commit that touched it, reachable from HEAD; a commit is the
// slice's own when its `Slice:` trailer names one of `names` or it is among `commits` (those an evidence measured). Another change's commits
// and uncommitted work on the same files are not the slice's, so they never count. A file no own commit touched (work that was checked
// uncommitted and is still so) is read from the working tree, as before. Returns { file: blob, or null when the file is gone }.
export function blobsAsOwned(repo, files, names, commits = []) {
  if (!files.length) return {};
  const mine = new Set(commits); const at = new Map(); const out = {};
  const log = git(['--literal-pathspecs', '-c', 'core.quotePath=false', 'log', '--no-renames', '--name-only', '--format=%x1e%H%x1f%(trailers:key=Slice,valueonly,separator=%x1f)', 'HEAD', '--', ...files], repo);
  for (const rec of log.split('\x1e').slice(1)) {   // newest first: the first own commit that names a file is its last
    const [head, ...rest] = rec.split('\n'); const [h, ...slices] = head.split('\x1f').map(x => x.trim());
    if (!mine.has(h) && !slices.some(x => names.includes(x))) continue;
    for (const f of rest.map(x => x.trim()).filter(Boolean)) if (files.includes(f) && !at.has(f)) at.set(f, h);
  }
  const byCommit = new Map(); for (const [f, h] of at) byCommit.set(h, [...(byCommit.get(h) || []), f]);
  for (const [h, list] of byCommit) {
    for (const f of list) out[f] = null;
    for (const line of git(['--literal-pathspecs', '-c', 'core.quotePath=false', 'ls-tree', '-r', '-z', '--full-tree', h, '--', ...list], repo).split('\0')) { const m = line.match(/^\d+ blob ([0-9a-f]+)\t(.+)$/); if (m && m[2] in out) out[m[2]] = m[1]; }
  }
  const left = files.filter(f => !at.has(f));
  return { ...out, ...(left.length ? blobsNow(repo, left) : {}) };
}
// What the checkpoint records (R71, R144): each of `files` as acceptance will compare it later. A file with work not yet committed is recorded as it
// is (that work will be the slice's own commit); a file already committed is recorded as of the slice's own last commit that touched it, so a
// later commit of another change on the same file does not make a re-check of this slice disagree with its acceptance.
export function blobsForRecord(repo, files, env, names, commits = []) {
  const cur = blobsOf(repo, files, env); if (!files.length) return cur;
  const head = {}; for (const line of git(['--literal-pathspecs', 'ls-tree', '-r', '-z', '--full-tree', 'HEAD', '--', ...files], repo).split('\0')) { const m = line.match(/^\d+ blob ([0-9a-f]+)\t(.+)$/); if (m) head[m[2]] = m[1]; }
  const clean = files.filter(f => (head[f] ?? null) === cur[f]);
  return { ...cur, ...(clean.length ? blobsAsOwned(repo, clean, names, commits) : {}) };
}
// Which tests a validate run covered (R148, R200, R239): `fast` (validate at checkpoint and change acceptance), `full` (validate:full, or
// validate when no validate:full exists, required for milestone acceptance and release), or `deep` (validate:deep on demand). A deeper level
// covers every shallower one (`deep` covers `full` and `fast`; `full` covers `fast`); a scoped run covers only itself.
// Evidence of before R148 has no `tests`: every run then was full.
export const FAST_TESTS = 'fast';
export const FULL_TESTS = 'full';
export const DEEP_TESTS = 'deep';
export const testsOf = e => e?.tests ?? FULL_TESTS;
export const testsCover = (ran, need) => ran === DEEP_TESTS || (ran === FULL_TESTS && need !== DEEP_TESTS) || ran === need;
// A green validate any earlier check ran on the same code (R148), whatever its slice, or none: among `files` (the evidence files the index
// lists: every change folder and .buddy), the latest by time whose code fingerprint is `code`, whose validate passed and whose tests
// cover `need`. Only validate is shared: the reviewer's verdict and the diff scan judge each slice on its own. Returns { file, e } (`file`
// relative to the repository), or null.
// Each candidate is read from its summary when it has one; only the one chosen is read whole.
// A green from another change is reused only if it was got with the same tools (the system and the Node version): one from another machine could hide a failure that today's tools show. Age is no reason: the code fingerprint covers lockfiles and every file but docs (2026-12-19). Each one left out says why in `refusals` (an array the caller passes).
export const currentEnvironment = () => ({ platform: process.platform, node: process.version });
const sameEnvironment = (a, b) => !!a && !!b && a.platform === b.platform && a.node === b.node;
// Whether the green of evidence `e` may still be reused: the run that really happened (a reused result counts from its origin) got it with the same tools.
// null when it may, else the reason it may not (R168, R176).
export function reuseRefusal(e, { now = new Date(), environment = currentEnvironment() } = {}) {
  const ran = e.validate_reused ?? e; const env = e.validate_reused ? e.validate_reused.environment : e.environment;
  if (!sameEnvironment(env, environment)) return env ? 'a green on the same code was got with other tools (another system or Node version)' : 'a green on the same code does not say which tools it was got with';
  return null;
}
// What defines the goal of a change, for deciding whether the reviewer's verdict still stands: its criteria, what it leaves out, the assumptions announced and how each criterion is tried.
export const goalHashOf = data => crypto.createHash('sha256').update(JSON.stringify({ c: data?.criteria || [], x: data?.excludes || [], a: (data?.assumptions || []).map(a => [a.id, a.text, a.if_otherwise]), h: (data?.howto || []).map(({ evidence, ...h }) => h) })).digest('hex').slice(0, 16);
// Has the required test level passed on the code as it is now? (acceptance asks it, R173, R200, R239) It is the same search as sharing a result
// between changes: a green run covering `need` (default `full`), on exactly this code, got with the same tools. { ok, from } or { ok: false, why }.
// `quick`: for what is only shown, never for accepting (proc.mjs copyIndex).
export function suiteGreen(repo, files, { need = FULL_TESTS, now = new Date(), environment = currentEnvironment(), quick = false } = {}) {
  const refusals = []; const r = sharedValidate(repo, files, codeHash(repo, { quick }), need, { now, environment, refusals });
  return r ? { ok: true, from: r.file, when: r.e.when ?? null, slice: r.e.slice ?? null } : { ok: false, why: refusals[0] ?? 'it has not run on this code' };
}
// What a checkpoint does not reuse (X1 of reuse-tests-dev-ran): a pass `buddy suite` kept, itself or through an earlier check that reused it, when any
// evidence shows that the tests failed on the same code with the same tools, before or after it. A pass a checkpoint got itself is not held back.
// Acceptance and milestones do not ask this: after a red the machine caused, they must be able to go green on the same code.
const keptBySuite = e => (e.validate_reused ? /-(quick|suite|deep)\.json$/.test(e.validate_reused.from ?? '') : e.decision === 'SUITE') || Object.values(e.parts ?? {}).some(p => p.by === 'suite');
const red = s => !!s.validate_rerun || !!s.times?.rerun || (!!s.validate_exit && s.checks?.validate !== 'not run' && !s.reasons.includes(TIMED_OUT)) || Object.values(s.parts ?? {}).some(p => PART_RED.includes(p.result));
// Whether any of `files` shows such a failure: validate red, or passed only on its repeat (a repeat, even one stopped, says the first run failed).
// A run stopped for time or with no tests is not a failure. Read from the summaries.
export const failedOn = (files, code, environment = currentEnvironment()) => files.some(f => {
  const s = readSummary(f); return s?.code_hash === code && sameEnvironment(s.environment, environment) && red(s);
});
export const suiteRefused = (e, files, code) => keptBySuite(e) && failedOn(files, code);
// A run during which the code of a part changed is no pass of the code it started on either.
export const partChanged = e => Object.values(e.parts ?? {}).some(p => p.result === 'changed');
// `checking`: the caller is a checkpoint, which holds to the rule above.
export function sharedValidate(repo, files, code, need = FULL_TESTS, { now = new Date(), environment = currentEnvironment(), refusals = [], checking = false } = {}) {
  let best = null; let failed;
  for (const f of files) {
    const e = readSummary(f); if (!e) continue;
    if (e.code_hash !== code || e.validate_exit !== 0 || e.validate_rerun || partChanged(e) || !testsCover(testsOf(e), need)) continue;   // passed only on its rerun: not shared (R155)
    const refused = reuseRefusal(e, { now, environment }); if (refused) { refusals.push(refused); continue; }   // a reused result counts from the run that really happened
    if (checking && keptBySuite(e) && (failed ??= failedOn(files, code, environment))) { refusals.push('the tests failed or passed only when repeated on this same code, so a pass kept by buddy suite is not used'); continue; }
    if (!best || String(e.when) > String(best.e.when)) best = { f, e };
  }
  if (!best) return null;
  try { return { file: path.relative(repo, best.f).split(path.sep).join('/'), e: JSON.parse(fs.readFileSync(best.f, 'utf8')) }; } catch { return null; }
}

// The files of the checkpoint evidence (R148): `evidence-<time>-<mark>.json`, and beside each one its short summary,
// `evidence-<time>-<mark>.summary.json`, written by the checkpoint in the same step from the same evidence (evidenceSummary), which the index
// and the search for a test result to reuse read instead of the whole file. verify reports a summary that does not match its evidence.
// The mark is 8 characters made from the piece and the run, never their names (R212): the name is 41 characters, 49 with its summary, so a
// path stays short on Windows, and two pieces checked in the same second do not share a file. The files of before carry the run's name and
// are read the same: every reader takes any `evidence-*.json`, in the order of the time in its name, and finds the piece inside the file.
export const evidenceName = (when, piece, run) => `evidence-${when.slice(0, 19).replace(/:/g, '')}Z-${crypto.createHash('sha256').update(`${piece ?? ''}
${run}`).digest('hex').slice(0, 8)}.json`;
export const EVIDENCE_FILE = /^evidence-(?!.*\.summary\.json$).*\.json$/;
export const summaryFileOf = f => f.replace(/\.json$/, '.summary.json');
const pickReview = r => (r ? Object.fromEntries(['does_what_was_asked', 'weakens_or_hides_checks', 'not_run', 'unspecified_decisions'].filter(k => r[k] !== undefined).map(k => [k, r[k]])) : null);
export const evidenceSummary = e => ({
  schema: 'buddy/evidence-summary@1', when: e.when ?? null, slice: e.slice ?? null, decision: e.decision ?? null, reasons: e.reasons || [], checks: e.checks || {},
  code_hash: e.code_hash ?? null, ...(e.goal_hash ? { goal_hash: e.goal_hash } : {}), ...(e.environment ? { environment: e.environment } : {}), files_hash: !!e.files_hash, validate_exit: e.validate_exit ?? null, ...(e.tests ? { tests: e.tests } : {}),
  review: pickReview(e.review), ...(e.review_reused ? { review_reused: e.review_reused } : {}), ...(e.validate_reused ? { validate_reused: e.validate_reused } : {}), ...(e.validate_rerun ? { validate_rerun: e.validate_rerun } : {}), ...(e.validate_failed ? { validate_failed: e.validate_failed } : {}), ...(e.reclassified ? { reclassified: e.reclassified } : {}), ...(e.times ? { times: e.times } : {}), ...(e.parts ? { parts: e.parts } : {}),
});
// The summary of evidence file `f`: its summary file when there is one that reads, else made from the whole file; null when neither reads.
export function readSummary(f) {
  try { return JSON.parse(fs.readFileSync(summaryFileOf(f), 'utf8')); } catch { /* none, or unreadable: the whole file */ }
  try { return evidenceSummary(JSON.parse(fs.readFileSync(f, 'utf8'))); } catch { return null; }
}
// Writes evidence `e` to `file` and its summary beside it, in one step.
export function writeEvidence(file, e) {
  fs.writeFileSync(file, JSON.stringify(e, null, 1) + '\n'); fs.writeFileSync(summaryFileOf(file), JSON.stringify(evidenceSummary(e), null, 1) + '\n');
}
export const filesHash = blobs => crypto.createHash('sha256').update(Object.keys(blobs).sort().map(f => `${f}\t${blobs[f]}`).join('\n')).digest('hex').slice(0, 16);

// The latest checkpoint evidence of slice `id` among the evidence files of a change folder (named by time, so the last by name is the latest);
// null when none was kept. `cache` keeps what a folder holds, read once per board. `reclassified` is the list the record of `id` keeps
// (R140): the evidence is returned with the reclassifications of its review read in (see withReclassified); the file is never changed.
export function latestEvidence(dir, id, cache = new Map(), reclassified) {
  if (!cache.has(dir)) cache.set(dir, fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => EVIDENCE_FILE.test(f)).sort().map(f => { try { return { file: f, e: JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) }; } catch { return null; } }).filter(Boolean) : []);
  const last = cache.get(dir).filter(x => x.e.slice === id).pop();
  return last ? withReclassified(last.e, last.file, reclassified) : null;
}
// The latest evidence file of slice `id` in `dir` (its name, and what it holds), or null.
export function latestEvidenceFile(dir, id) {
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => EVIDENCE_FILE.test(f)).sort().reverse() : [];
  for (const f of files) { try { const e = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); if (e.slice === id) return { file: f, e }; } catch { /* not evidence that reads */ } }
  return null;
}
// A reclassification is kept in the record, never in the evidence (R140): `{ evidence, n, costly, by, at }`, where `evidence` names the
// evidence file whose review holds decision n. A checkpoint that reused a review holds the same decisions, so it is matched by the
// evidence that review came from (`review_reused.from`). The evidence returned carries them in `reclassified`, over what an evidence of
// before R140 kept itself (still read); the latest entry for a number wins. The owner's answer (`answer: stays|changes`, with the `text`
// of the decision) also follows its text into a later review, so that what he answered does not come back as a question.
export const reviewFileOf = (file, ev) => ev?.review_reused?.from ?? file;
export function withReclassified(ev, file, list) {
  if (!ev || !list?.length) return ev;
  const key = reviewFileOf(file, ev); const texts = decisionsOf(ev.review).map(d => d.text);
  const mine = list.filter(x => x.evidence === key).map(x => [x.n, x]);
  texts.forEach((t, i) => { const hit = list.filter(x => (x.evidence === key && x.n === i + 1) || (x.answer && x.text === t)).pop(); if (hit) mine.push([i + 1, hit]); });
  if (!mine.length) return ev;
  return { ...ev, reclassified: { ...(ev.reclassified || {}), ...Object.fromEntries(mine.map(([n, x]) => [String(n), { costly: x.costly === true, by: x.by || 'buddy', at: x.at, ...(x.answer ? { answer: x.answer } : {}) }])) } };
}
// What the owner answered in a record (its `reclassified`): [{ text, answer }], the latest entry for each decision, and for each text. A later
// `costly` or `cheap` on the same decision takes the answer back: they are not answers.
export function answersOf(list = []) {
  const byDecision = new Map(list.map(x => [`${x.evidence}#${x.n}`, x]));
  return [...new Map([...byDecision.values()].filter(x => x.answer).sort((a, b) => String(a.at).localeCompare(String(b.at))).map(x => [x.text, x])).values()];
}
// The latest evidence of slice `id` whose review ran, with the record's reclassifications read in; null when there is none. A check whose
// reviewer did not run answers nothing about what the owner asked to change.
export function reviewedEvidence(dir, id, reclassified) {
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => EVIDENCE_FILE.test(f)).sort().reverse() : [];
  for (const f of files) { try { const e = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); if (e.slice === id && e.review && !e.review.not_run && e.review.does_what_was_asked !== null) return withReclassified(e, f, reclassified); } catch { /* not evidence that reads */ } }
  return null;
}
// What a delivered piece needs the owner for, in plain words: the reasons of its latest checkpoint and the departures from the prototype
// still to decide. No evidence at all is an exception too: nothing says the piece passed. Empty: the piece is clean.
// A check that did not run is never clean (R76): it is named first, and the reason that only repeats it is left out.
// The decisions that are reasons (the owner's, the defects, those with no place, what he asked to change) are read again from the decisions,
// so that a reclassification and the owner's answers count.
export function pieceExceptions(r, ev) {
  const unrun = notRun(ev).map(k => `${CHECK_NAMES[k]} did not run`);
  const reasons = (ev?.reasons || []).filter(x => !(unrun.length && x.startsWith('independent reviewer not run:')) && !DECISION_REASONS.some(p => x.startsWith(p)));
  const decided = decisionReasons(ev?.unspecified ?? unspecifiedOf(ev));   // the index's summary carries them read
  return [...(!ev ? ['no checkpoint evidence was kept for it'] : [...unrun, ...reasons, ...decided]), ...(r.departures ? [`${r.departures} departure${r.departures === 1 ? '' : 's'} from the prototype to decide`] : [])];
}

// The notes of a delivered piece that are still open (R250, RQ7): those of its latest checkpoint (the only one read), less what was settled after it:
// the stop-and-hand-it-over line (the piece is delivered), a way to try that is written now, and a way to try the reviewer found wanting that was rewritten
// after the checkpoint (the way keeps the time it was set, `at`; one set before that was kept, or with no time, stays open). `data` is the piece's record.
export const WAYS_UNPROVEN = 'independent reviewer: a way to try a criterion would not prove it (';
export function openNotes(ev, data) {
  const ways = new Map((data?.howto || []).map(h => [h.criterion, h])); const when = Date.parse(ev?.when);
  const settled = n => {
    if (n.includes(ESCALATED)) return true;
    const none = /^no way to try ([A-Z0-9, ]+) is written/.exec(n); if (none) return none[1].split(',').every(c => ways.has(c.trim()));
    if (!n.startsWith(WAYS_UNPROVEN)) return false;
    const ids = [...n.matchAll(/(?:\(|\| )(AC\d+):/g)].map(m => m[1]); return ids.length > 0 && ids.every(c => Date.parse(ways.get(c)?.at) > when);
  };
  return pieceExceptions({ departures: 0 }, ev).filter(n => !settled(n));
}

// What a checkpoint says apart, never a reason by itself (R155): the screens the reviewer could not compare with the prototype, and the tests
// that failed and then passed on validate's one rerun, to fix. -> ['unstable test(s) to fix: <names>', 'not verified by the reviewer: <screen: why>']
// A screen the reviewer could not verify: a line "screen: why", whether the reviewer wrote a line or an object { screen, why, how_to_verify }.
export const notVerifiedOf = review => (Array.isArray(review?.not_verified) ? review.not_verified.map(x => (x && typeof x === 'object' ? [x.screen, x.why].filter(Boolean).join(': ') : String(x ?? '')).trim()).filter(Boolean) : []);
// What would let a reviewer verify those screens next time, as the reviewer said it: ["screen: how"].
export const verifyHintsOf = review => (Array.isArray(review?.not_verified) ? review.not_verified.filter(x => x && typeof x === 'object' && String(x.how_to_verify ?? '').trim()).map(x => `${x.screen ? `${x.screen}: ` : ''}${String(x.how_to_verify).trim()}`) : []);
export const unstableOf = ev => { const r = ev?.validate_rerun; return r ? (r.names?.length ? `${r.names.join(', ')}${r.names_readable === false ? ' (and others whose names could not be read)' : ''}` : 'names not readable') : null; };
export const apartOf = ev => [...(unstableOf(ev) ? [`unstable test(s) to fix: ${unstableOf(ev)}`] : [])];   // a screen nobody could verify is an exception, not something said apart

// The decisions the reviewer found that nobody specified (R114, R136): [{ n, text, kind, costly, why?, could_lose_data?, reclassified? }].
// The reviewer says where each one goes (`goes`: owner, defect, answered, settled). The older forms are still read: a boolean `costly`
// (the owner's, or settled) and a plain string (settled). An object with neither has no place (`unplaced`) and is never counted as settled.
// `reclassified` (read in from the record by withReclassified, or kept by an evidence of before R140) corrects it by number: the owner's
// answer (`stays`, `changes`), or costly and cheap (`buddy slice decision`): Buddy raises one to costly; only the owner lowers one to
// cheap (R139), and such a one is `lowered`. `kind` is where it ends up: owner, defect, unplaced, answered, settled, stays or changes;
// `costly` says it waits for the owner.
export const COSTLY = 'costly decision nobody specified: ';
export const DEFECT = 'goes back to Dev, it contradicts what was decided (not a question for you): ';
export const UNPLACED = 'decision the reviewer did not place (not counted as settled): ';
export const ASKED_CHANGE = 'you asked to change this, so it goes back to Dev: ';
export const DECISION_REASONS = [COSTLY, DEFECT, UNPLACED, ASKED_CHANGE];
export const GOES = ['owner', 'defect', 'answered', 'settled'];
// The words the checkpoint ends its reasons with when a third round still has findings: the work stops until the owner decides (R249).
export const TIMED_OUT = 'validate was stopped: it did not finish in time';   // the reason of a check the machine did not finish in time: not a review round (show-rework-as-cost)
export const ESCALATED = 'hand the matter to the owner';
export const costlyReason = x => `${COSTLY}${x.text}`;
export const decisionReasons = list => list.flatMap(x => (x.costly ? [costlyReason(x)] : x.kind === 'defect' ? [`${DEFECT}${x.text}${x.why ? ` (${x.why})` : ''}`]
  : x.kind === 'unplaced' ? [`${UNPLACED}${x.text}`] : x.kind === 'changes' ? [`${ASKED_CHANGE}${x.text}`] : []));
export const decisionsOf = review => (Array.isArray(review?.unspecified_decisions) ? review.unspecified_decisions : []).map(d => {
  if (typeof d === 'string') return { text: d, costly: false };
  const text = String(d?.text ?? '');
  if (GOES.includes(d?.goes)) return { text, goes: d.goes, costly: d.goes === 'owner', ...(d.why ? { why: String(d.why) } : {}), ...(d.could_lose_data === true ? { could_lose_data: true } : {}) };
  return typeof d?.costly === 'boolean' ? { text, costly: d.costly } : { text, costly: false, unplaced: true };
}).filter(d => d.text.trim());
export const unspecifiedOf = ev => decisionsOf(ev?.review).map((d, i) => {
  const re = ev?.reclassified?.[String(i + 1)]; const { unplaced, goes, costly, ...rest } = d;
  const kind = re?.answer ?? (re ? (re.costly === true ? 'owner' : 'settled') : unplaced ? 'unplaced' : goes ?? (costly ? 'owner' : 'settled'));
  return { n: i + 1, ...rest, kind, costly: kind === 'owner', ...(re ? { reclassified: true, by: re.by || 'buddy' } : {}), ...(re && !re.answer && re.costly !== true && re.by === 'owner' ? { lowered: true } : {}) };
});
// The rules that applied at the check, each with what was found of it: the reviewer's answer, or a program's (met when the tests and the scan
// passed). -> [{ id, text, answer: 'met' | 'not met' | 'does not apply' | 'not answered', why? }]
export function rulesSaid(ev) {
  const ra = ev?.rules_applied; if (!ra) return [];
  const ans = new Map((Array.isArray(ev.review?.rules) ? ev.review.rules : []).map(a => [String(a?.id), a])); const ran = ev.checks?.validate === 'passed' && ev.checks?.scan === 'passed';
  return [...ra.reviewer.map(r => { const a = ans.get(r.id); return { id: r.id, text: r.text, answer: ['met', 'not met', 'does not apply'].includes(a?.answer) ? a.answer : 'not answered', ...(a?.why ? { why: a.why } : {}) }; }),
    ...ra.program.map(r => ({ id: r.id, text: r.text, answer: ran ? 'met' : 'not answered', why: ran ? 'checked by a program at the check' : 'a program checks it, and the check did not pass' }))];
}
// The checks of a checkpoint (R76), each passed, failed, not run or not applicable; the words the owner reads for each.
export const CHECKS = ['validate', 'scan', 'acceptance_guard', 'reviewer', 'prototype_departures'];
const CHECK_NAMES = { validate: 'validate', scan: 'the scan', acceptance_guard: 'the acceptance guard', reviewer: 'the reviewer', prototype_departures: 'the check of departures from the prototype' };
export const notRun = ev => CHECKS.filter(k => ev?.checks?.[k] === 'not run');
// "validate passed · scan passed · reviewer not run ...": `notes` adds a word after a check (where its result was reused from).
export const checksText = (checks, notes = {}) => CHECKS.filter(k => checks[k]).map(k => `${k.replace(/_/g, ' ')} ${checks[k]}${notes[k] ? ` (${notes[k]})` : ''}`).join(' · ');
export const exceptionsText = (list, n = 3) => list.slice(0, n).map(x => String(x).slice(0, 160)).join('; ') + (list.length > n ? `; and ${list.length - n} more` : '');

// How long each part of a check took (measure-check-times): the checkpoint times them itself and keeps them in its evidence, in seconds (`times`); a part reused
// from an earlier check took 0 and says so. The machine is the system the evidence names. A check of before has no times: not measured, never zero, out of the sums.
export const TIME_PARTS = ['waited', 'validate', 'rerun', 'scan', 'reviewer', 'rest'];   // waited: for another check's tests on the same computer
export const machineOf = e => ({ win32: 'Windows', darwin: 'macOS', linux: 'Linux' })[e?.environment?.platform] ?? e?.environment?.platform ?? 'unknown machine';
const minutesOf = s => Math.round(s / 6) / 10;
// The time of the checks `evs` (evidence or summaries) by machine, the slowest machine first and in each its parts slowest first, in minutes with one decimal:
// what the board, the digest and both panels show, so they show the same numbers. { measured, not_measured, machines: [{ machine, checks, minutes, parts: [{ part, minutes, reused? }] }] }
export function checkTimes(evs) {
  const by = new Map(); let notMeasured = 0;
  for (const e of evs) {
    const t = e?.times; if (!t?.total) { notMeasured++; continue; }
    const k = machineOf(e); const m = by.get(k) ?? { machine: k, checks: 0, seconds: 0, parts: {} }; by.set(k, m); m.checks++; m.seconds += t.total.seconds;
    const known = TIME_PARTS.reduce((n, p) => n + (t[p]?.seconds ?? 0), 0);
    for (const p of TIME_PARTS) {
      const x = p === 'rest' ? { seconds: Math.max(0, t.total.seconds - known) } : t[p]; if (!x || (p === 'rest' && !x.seconds)) continue;
      const q = (m.parts[p] ??= { part: p, seconds: 0, reused: 0 }); q.seconds += x.seconds; if (x.reused) q.reused++;
    }
  }
  const machines = [...by.values()].sort((a, b) => b.seconds - a.seconds).map(m => ({ machine: m.machine, checks: m.checks, minutes: minutesOf(m.seconds),
    parts: Object.values(m.parts).filter(p => p.part !== 'waited' || minutesOf(p.seconds)).sort((a, b) => b.seconds - a.seconds || TIME_PARTS.indexOf(a.part) - TIME_PARTS.indexOf(b.part)).map(p => ({ part: p.part, minutes: minutesOf(p.seconds), ...(p.reused ? { reused: p.reused } : {}) })) }));
  return { measured: evs.length - notMeasured, not_measured: notMeasured, machines };
}
// "tests 22 min, reviewer 6 min, scan 1 min, total 29 min, Windows": one such line for each machine, and how many checks were not measured; '' with no check.
// In English or Spanish: the panels (panel/claude/hooks/words.js) keep a copy and core/test/checktimes.test.mjs fails when the two say it differently.
export const TIME_WORDS = {
  en: { head: 'check time', waited: 'waited', validate: 'tests', rerun: 'tests rerun', scan: 'scan', reviewer: 'reviewer', rest: 'the rest', total: 'total', reused: 'reused', of: (k, n) => ` in ${k} of ${n} checks`, checks: n => `${n} check${n === 1 ? '' : 's'}`, none: n => `${n} check${n === 1 ? '' : 's'} not measured` },
  es: { head: 'tiempo de las comprobaciones', waited: 'espera', validate: 'pruebas', rerun: 'repetición de pruebas', scan: 'escaneo', reviewer: 'revisor', rest: 'el resto', total: 'total', reused: 'reutilizado de una comprobación anterior', of: (k, n) => ` en ${k} de ${n} comprobaciones`, checks: n => `${n} ${n === 1 ? 'comprobación' : 'comprobaciones'}`, none: n => `${n} ${n === 1 ? 'comprobación' : 'comprobaciones'} sin medir` },
};
export const checkTimesText = (t, l = 'en') => { const w = TIME_WORDS[l] ?? TIME_WORDS.en; return [...t.machines.map(m => `${m.parts.map(p => `${w[p.part]} ${p.minutes} min${p.reused ? ` (${w.reused}${m.checks > 1 ? w.of(p.reused, m.checks) : ''})` : ''}`).join(', ')}, ${w.total} ${m.minutes} min, ${m.machine}${m.checks > 1 ? `, ${w.checks(m.checks)}` : ''}`),
  ...(t.not_measured ? [w.none(t.not_measured)] : [])].join('; '); };
