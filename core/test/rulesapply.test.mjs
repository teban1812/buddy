import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readRules, applies, pick, readyMissing, definitionWarnings, CAP } from '../src/rules.mjs';
import { startSlice, moveSlice, readSlice } from '../src/slicestore.mjs';
import { withWays } from './_ready.helper.mjs';
import { decideV0 } from '../src/decide.mjs';
import { resumeBrief, briefText } from '../src/resume.mjs';
import { acceptCard } from '../src/slicestore.mjs';
import { clean, setup, run, G } from './_checkpointslice.helper.mjs';

// define-ready-and-done-per-library (R361, D-2026-12-02-1f99, D-2026-12-03-eba6): a library's definitions of ready and done as short lists, each item with its
// scope, when it applies from a list fixed in Buddy, who checks it and whether it is mandatory; the rules that apply picked from what a change touches.
const HEAD = '| Id | Zone | Rule | Scope | Applies when | Checked by | Prevents |\n| :-- | :-- | :-- | :-- | :-- | :-- | :-- |\n';
const row = (id, zone, text, scope, when, by) => `| ${id} | ${zone} | ${text} | ${scope} | ${when} | ${by} | a problem |\n`;
function project(files) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'rules-'));
  for (const [f, t] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), t); }
  return d;
}
const STD = '| Id | Zone | Rule | Applies when | Checked by | Prevents |\n| :-- | :-- | :-- | :-- | :-- | :-- |\n'
  + '| QLT-1 | must | Every change of behaviour comes with tests. | always | program: the scan; reviewer | x |\n'
  + '| DAT-1 | must | A unique key is a unique constraint in the database. | migrations | reviewer | x |\n'
  + '| DSN-1 | must | Text has enough contrast. | screens | reviewer | x |\n'
  + '| DEP-1 | must | A new dependency has a permissive licence. | paths: **/package.json | reviewer | x |\n'
  + '| STK-3 | prefer | The API is organised by feature. | always | reviewer | x |\n'
  + '| GIT-1 | must | Commits follow Conventional Commits. | always | program: the commit check | x |\n';
const DOD = HEAD + row('DOD-1', 'must', 'Each criterion is met.', 'change', 'always', 'reviewer') + row('DOD-5', 'must', 'Screens pass the accessibility check.', 'change', 'screens', 'program: axe; reviewer')
  + row('DOD-7', 'prefer', 'The owner tried it on his phone.', 'change', 'always', 'owner') + row('DOD-6', 'must', 'The whole suite passes.', 'milestone', 'always', 'program: the suite');
const DOR = HEAD + row('DOR-1', 'must', 'The change has criteria.', 'change', 'always', 'program: Buddy\'s ready rule') + row('DOR-3', 'must', 'A criterion about money carries an example with numbers.', 'change', 'always', 'owner')
  + row('DOR-6', 'prefer', 'Buddy asked about duplicates, ranges and dates, meanings and states.', 'change', 'always', 'owner') + row('DOR-8', 'must', 'A fix names how to reproduce it.', 'change', 'kind: fix', 'owner');
const lib = () => project({ 'docs/standards/general/standards.md': STD, 'docs/standards/general/definition-of-done.md': DOD, 'docs/standards/general/definition-of-ready.md': DOR });

test('AC1: each item of a definition says its scope, when it applies, who checks it and whether it is mandatory, read from its table', () => {
  const r = readRules(lib()); const one = id => r.find(x => x.id === id);
  assert.deepEqual({ ...one('DOD-5') }, { id: 'DOD-5', zone: 'must', text: 'Screens pass the accessibility check.', file: 'docs/standards/general/definition-of-done.md', def: 'done', scope: 'change', when: 'screens', by: ['program', 'reviewer'] });
  assert.equal(one('DOD-6').scope, 'milestone'); assert.deepEqual(one('DOR-3').by, ['owner']); assert.equal(one('DOR-6').zone, 'prefer');
  assert.equal(one('QLT-1').def, null, 'a rule of the standards is no item of a definition');
});

test('AC1: an older table without the new columns still reads, each rule applying always to a change', () => {
  const r = readRules(project({ 'docs/standards/general/definition-of-done.md': '| Id | Zone | Rule | Checked by | Prevents |\n| :-- | :-- | :-- | :-- | :-- |\n| DOD-4 | must | The docs are up to date. | reviewer, at the checkpoint | stale docs |\n' }));
  assert.deepEqual(r.map(x => [x.id, x.scope, x.when, x.by.join()]), [['DOD-4', 'change', 'always', 'reviewer']]);
  assert.deepEqual(readRules(project({ 'docs/standards/general/quality-goals.md': '| Id | Zone | Goal | Target |\n| :-- | :-- | :-- | :-- |\n| QG-1 | proposal | Kept | 5 years |\n' })), [], 'a table that is not of rules is no rule');
});

test('AC1, the example that meets it: a definition of 7 items has no warning; the one that does not: 8 items for a change get a warning', () => {
  const items = n => HEAD + Array.from({ length: n }, (_, i) => row(`DOD-${i + 1}`, 'must', 'Something.', 'change', 'always', 'reviewer')).join('');
  assert.deepEqual(definitionWarnings(readRules(project({ 'docs/standards/general/definition-of-done.md': items(CAP) }))), []);
  assert.match(definitionWarnings(readRules(project({ 'docs/standards/general/definition-of-done.md': items(CAP + 1) }))).join('\n'), /the Definition of Done has 8 items for a change: keep it to 7 or fewer/);
});

test('AC1: when an item applies comes from the fixed list; a word Buddy does not know is warned of and applies always', () => {
  const w = definitionWarnings(readRules(project({ 'docs/standards/general/definition-of-done.md': HEAD + row('DOD-1', 'must', 'Something.', 'change', 'tuesdays', 'reviewer') + row('DOD-2', 'must', 'Else.', 'sprint', 'always', 'reviewer') })));
  assert.match(w.join('\n'), /DOD-1 applies when "tuesdays", which Buddy does not know \(always, paths, kind, screens, migrations\): it applies always/);
  assert.match(w.join('\n'), /DOD-2 has the scope "sprint": a change or a milestone/);
  assert.equal(applies('tuesdays', { files: [], final: true }), true);
  assert.equal(applies('kind: fix, feat', { kind: 'fix' }), true); assert.equal(applies('kind: fix', { kind: 'feat', final: false }), false);
  assert.equal(applies('paths: src/**/*.ts', { files: ['src/a/b.ts'], final: true }), true); assert.equal(applies('paths: src/*.ts', { files: ['src/a/b.ts'], final: true }), false);
  assert.equal(applies('migrations', { files: ['db/migrations/0002_x.sql'], final: true }), true); assert.equal(applies('migrations', { files: [], final: false }), null, 'before the check a migration may still come');
  assert.equal(applies('migrations; screens', { files: ['web/src/App.tsx'], final: true }), true, 'several conditions: any of them');
});

test('AC5: a project with no definitions and no rule tables has nothing to pick, warn or ask: it works as today', () => {
  const d = project({ 'docs/standards/general/standards.md': '# Standards\n\nPlain prose, no table.\n' });
  assert.deepEqual(pick(d, { id: 'x', kind: 'feat' }), { rules: [], maybe: [], departed: [] }); assert.deepEqual(readyMissing(d, { id: 'x', kind: 'feat' }), []); assert.deepEqual(definitionWarnings(readRules(d)), []);
});

// AC2: the hand-over picks from what the change touches; the check picks again from the files it really touched, and its pick wins
const withLib = d => { for (const [f, t] of Object.entries({ 'docs/standards/general/standards.md': STD, 'docs/standards/general/definition-of-done.md': DOD, 'docs/standards/general/definition-of-ready.md': DOR })) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), t); } };
test('AC2: at the hand-over a change that covers a screen gets the must rules and the items that apply to a screen, and no database rule among them', () => {
  const p = pick(lib(), { id: 'x', kind: 'feat', screens: ['orders'] });
  assert.deepEqual(p.rules.map(r => r.id), ['DOD-1', 'DOD-5', 'DOD-7', 'QLT-1', 'DSN-1', 'GIT-1']);
  assert.deepEqual(p.maybe.map(r => r.id), ['DAT-1', 'DEP-1'], 'a migration or a package file not touched yet is named as what applies if touched');
  assert.ok(!p.rules.some(r => r.id === 'STK-3' || r.id === 'DOD-6'), 'no prefer rule of the standards, no item of a milestone');
  const none = pick(lib(), { id: 'x', kind: 'feat' }); assert.ok(!none.rules.some(r => r.id === 'DSN-1') && none.maybe.some(r => r.id === 'DSN-1'), 'a change with no screen yet: the screen rules only if it touches one');
});
test('AC2: Dev\'s brief lists the rules that apply instead of pointing at the whole standards folder', () => {
  const { d, id } = setup(); withLib(d); const t = briefText(resumeBrief(d, id, new Date()));
  assert.match(t, /Rules you build to: the `must` rules of docs\/standards\/ and the items of the Definition of Done that apply to what this change touches\. The check picks them again/);
  assert.match(t, /\n {2}QLT-1 {2}Every change of behaviour comes with tests\. {2}\(docs\/standards\/general\/standards\.md; checked by program, reviewer\)\n/);
  assert.match(t, /If you touch what they name, these apply too: DOD-5 \(screens\), DAT-1 \(migrations\), DSN-1 \(screens\), DEP-1 \(paths: \*\*\/package\.json\)\n/);
  assert.doesNotMatch(t, /\n {2}DAT-1 |\n {2}STK-3 |\n {2}DOR-3 /);
});
test('AC2: the brief always names every file of the standards to consult, even one none of whose rules apply, and normative.md', () => {
  const { d, id } = setup(); withLib(d);
  fs.mkdirSync(path.join(d, 'docs/standards/reports'), { recursive: true }); fs.writeFileSync(path.join(d, 'docs/standards/reports/standards.md'), '| Id | Zone | Rule | Applies when | Checked by | Prevents |\n| :-- | :-- | :-- | :-- | :-- | :-- |\n| RPT-1 | must | A report is paged. | paths: reports/** | reviewer | x |\n');
  fs.writeFileSync(path.join(d, 'docs/standards/normative.md'), '# Normative documents\n');
  const t = briefText(resumeBrief(d, id, new Date()));
  assert.doesNotMatch(t, /\n {2}RPT-1 /, 'its rule does not apply');
  const rest = t.slice(t.indexOf("The rest of the project's rules, to consult when you need them:\n"));
  assert.ok(rest.length > 70 && t.indexOf('Rules you build to') < t.indexOf('The rest of the project'), 'the line comes after the rules');
  for (const f of ['docs/standards/general/definition-of-done.md', 'docs/standards/general/definition-of-ready.md', 'docs/standards/general/standards.md', 'docs/standards/normative.md', 'docs/standards/reports/standards.md']) assert.match(rest, new RegExp(`\\n {2}${f.replace(/[./]/g, '\\$&')}\\n`), f);
});
test('AC2, AC4: at the check the reviewer is asked rule by rule for what the files really touched bring, the check\'s pick winning', () => {
  const { d, id } = setup(); withLib(d); fs.mkdirSync(path.join(d, 'migrations')); fs.writeFileSync(path.join(d, 'migrations/0002_unique.sql'), 'create unique index x on t(k);\n');
  let seen = ''; run(d, id, { review: p => { seen = p; return clean(); } });
  const asked = seen.slice(seen.indexOf('The rules that apply to this change'));
  assert.match(asked, /For EACH one answer in "rules": \[\{"id": "<rule id>", "answer": "met" \| "not met" \| "does not apply", "why": "<one sentence>"\}\]/);
  for (const r of ['QLT-1', 'DAT-1', 'DOD-1']) assert.match(asked, new RegExp(`\\n {2}${r} `), `${r} applies`);
  for (const r of ['DSN-1', 'DEP-1', 'STK-3', 'DOR-3', 'DOD-6']) assert.doesNotMatch(asked, new RegExp(`\\n {2}${r} `), `${r} does not apply`);
  assert.match(asked, /Checked by a program, not by you: GIT-1\./); assert.doesNotMatch(asked.split('Checked by a program')[0], /DOD-7/, 'what only the owner checks is not asked of the reviewer');
});

// AC3: before a change is made ready, what of the Definition of Ready is missing; a mandatory item blocks until the owner confirms it or departs from it, the rest warn
const refining = ({ kind } = {}) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'dor-')); G(d, 'init', '-q', '-b', 'main'); fs.mkdirSync(path.join(d, 'docs')); withLib(d);
  const s = startSlice({ repo: d, title: 'Charge the fee', request: 'Charge a fee', kind, criteria: ['The fee is charged'], excludes: ['Nothing beyond the criteria above'] }); withWays(d, s.id); return { d, id: s.id }; };
test('AC3, the example that does not meet it: a change missing a mandatory item is refused, naming it and the two ways on', () => {
  const { d, id } = refining();
  assert.throws(() => moveSlice(d, id, 'ready'), e => /not ready: the Definition of Ready is not met: DOR-3 A criterion about money carries an example with numbers\. \(docs\/standards\/general\/definition-of-ready\.md\)/.test(e.message)
    && e.message.includes(`buddy move ${id} ready --met DOR-3 --by owner`) && e.message.includes(`buddy decide --slice ${id} --departs`) && !/DOR-1|DOR-6|DOR-8/.test(e.message));
  assert.throws(() => moveSlice(d, id, 'ready', { met: ['DOR-3'] }), /only the Product Owner confirms an item of the Definition of Ready is met/);
  assert.equal(readSlice(d, id).data.status, 'refining');
});
test('AC3, the example that meets it: the owner confirms the mandatory item, it is recorded, and the item that is not mandatory only warns', () => {
  const { d, id } = refining(); const r = moveSlice(d, id, 'ready', { met: ['DOR-3'], by: 'owner' });
  assert.equal(r.data.status, 'ready'); assert.deepEqual(readSlice(d, id).data.ready_met, ['DOR-3']);
  assert.deepEqual(r.ready_warnings.map(w => w.message), ['Definition of Ready, not mandatory and not confirmed: DOR-6 Buddy asked about duplicates, ranges and dates, meanings and states.']);
});
test('AC3: a departure the owner recorded for this change lets it be ready without the item; an item for another kind of change is not asked', () => {
  const { d, id } = refining(); decideV0({ title: 'No example for the fee', requested_by: 'owner', decided_by: 'human', slice: id, context: 'c', options: 'a; b', outcome: 'a', reason: 'the fee is fixed', rules: [{ text: 'no example', origin: 'human' }], departs: ['docs/standards/general/definition-of-ready.md: DOR-3'] }, d);
  assert.equal(moveSlice(d, id, 'ready').data.status, 'ready');
  const fix = refining({ kind: 'fix' }); assert.throws(() => moveSlice(fix.d, fix.id, 'ready', { met: ['DOR-3'], by: 'owner' }), /DOR-8 A fix names how to reproduce it/);
});

// AC4: the reviewer answers met, not met or does not apply and why for each rule that applies and no program alone checks (R361); the owner sees each on the summary to accept
const answers = (over = {}) => ['QLT-1', 'DOD-1', 'DAT-1'].map(id => ({ id, answer: 'met', why: `${id} holds in the diff`, ...over[id] }));
const atCheck = () => { const { d, id } = setup(); withLib(d); fs.mkdirSync(path.join(d, 'migrations')); fs.writeFileSync(path.join(d, 'migrations/0002_unique.sql'), 'create unique index x on t(k);\n'); return { d, id }; };
test('AC4: a rule that applies left unanswered, or a must one not met, is a finding of the check', () => {
  const a = atCheck(); const r = run(a.d, a.id); assert.equal(r.decision, 'NEEDS_HUMAN'); assert.match(r.text, /the reviewer did not answer for 3 rule\(s\) that apply: DOD-1, QLT-1, DAT-1/);
  const b = atCheck(); const r2 = run(b.d, b.id, { review: () => ({ ...clean(), rules: answers({ 'DAT-1': { answer: 'not met', why: 'the key is compared as typed' } }) }) });
  assert.match(r2.text, /independent reviewer: rules not met \(DAT-1: the key is compared as typed\)/); assert.doesNotMatch(r2.text, /did not answer/);
});
test('AC4: on the summary to accept, each rule that applied with what the reviewer or a program said, what only the owner checks, and his departures', () => {
  const { d, id } = atCheck(); decideV0({ title: 'Docs later', requested_by: 'owner', decided_by: 'human', slice: id, context: 'c', options: 'a; b', outcome: 'a', reason: 'r', rules: [{ text: 'x', origin: 'human' }], departs: ['docs/standards/general/standards.md: QLT-1'] }, d);
  let seen = ''; const r = run(d, id, { review: p => { seen = p; return { ...clean(), rules: answers({ 'DAT-1': { answer: 'does not apply', why: 'the index is not a business key' } }) }; } });
  assert.equal(r.decision, 'APPROVE', r.text); assert.match(seen, /The Product Owner departed from QLT-1 for this change: do not report them\./);
  const card = acceptCard(d, id);
  assert.match(card, /The rules that applied to this change, said by the independent reviewer or a program \(3\):\n {2}DOD-1 {2}met: DOD-1 holds in the diff {3}\(Each criterion is met\.\)\n {2}DAT-1 {2}does not apply: the index is not a business key {3}\(A unique key is a unique constraint in the database\.\)\n {2}GIT-1 {2}checked by a program at the check/);
  assert.match(card, /Only you can check these \(1\): try each before you accept; skipping one is your decision, recorded as a departure:\n {2}DOD-7 {2}The owner tried it on his phone\./);
  assert.match(card, /You departed from: QLT-1 \[D-/);
});

// AC5, AC6: the default library, when its folder is beside this repository (it is its own repository): a short definition of ready and of done, every rule tagged
const LIB = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'buddy-default-library');
test('AC5, AC6: the default library ships short definitions whose items say scope, when, who checks and whether mandatory, asks the four questions, and tags its rules', { skip: fs.existsSync(path.join(LIB, 'standards')) ? false : 'the default library is not beside this repository' }, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'deflib-')); fs.mkdirSync(path.join(d, 'docs')); for (const f of ['general', 'cloudflare-better-auth']) fs.cpSync(path.join(LIB, 'standards', f), path.join(d, 'docs', 'standards', f), { recursive: true });   // as a project is born: the general ones and one profile's
  const r = readRules(d); assert.deepEqual(definitionWarnings(r), []);
  const defs = r.filter(x => x.def); assert.ok(defs.length >= 10);
  for (const x of defs) assert.ok(['change', 'milestone'].includes(x.scope) && (x.by.length || x.buddy) && ['must', 'prefer'].includes(x.zone),   // Buddy himself checks some ready items (fix-what-the-trial-found)
    `${x.file}: ${x.id} says its scope, who checks it and whether it is mandatory`);
  const dor6 = r.find(x => x.id === 'DOR-6'); for (const w of ['duplicates and equivalent values', 'ranges and dates', 'meanings nobody stated', 'the states a record goes through']) assert.ok(dor6.text.includes(w), w);
  for (const f of ['general/standards.md', 'general/design.md', 'general/definition-of-ready.md', 'general/definition-of-done.md']) assert.match(fs.readFileSync(path.join(d, 'docs/standards', f), 'utf8'), /\| Rule \|( Scope \|)? Applies when \|/, `${f} tags its rules with when they apply`);
  const screen = pick(d, { id: 'x', kind: 'feat', screens: ['orders'] }).rules.map(x => x.id); assert.ok(screen.includes('DSN-1') && !screen.includes('DAT-1') && !screen.includes('DB-1'), 'a screen and no database');
});
