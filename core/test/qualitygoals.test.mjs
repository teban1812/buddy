import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { addStatement, contextStatements, qualityLines, readContext } from '../src/context.mjs';
import { startMilestone, startSlice, moveSlice, stepAddTo, stepSetIn, howtoSet } from '../src/slicestore.mjs';
import { milestoneReview } from '../src/review.mjs';
import { toReady } from './_ready.helper.mjs';
import { run, tmp, put, g } from './_init.helper.mjs';

// read-prd-with-quality-list (R297, R306): the quality list when Buddy reads a PRD or discovers the product, and the quality goals a library proposes in its rules' format,
// written in their own section of the business context and measured in UAT.
const CORE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(CORE, f), 'utf8');
// The quality list and the quality goals are written once, in Buddy's reference agents/references/quality.md, which intake, discover, new-project and the
// milestone review read through `buddy help quality`; their sentences moved there with their text (lighten-what-the-model-reads). A skill is read with the reference it names.
const QUALITY = 'agents/references/quality.md';
// The skills reach it through the program (`buddy help quality`), so no file outside the project has to be opened.
const withQuality = f => { const s = read(f); assert.ok(s.includes('`buddy help quality`'), `${f} names buddy help quality`); return `${s}\n${read(QUALITY)}`; };
const base = { name: 'Acme', contract: 2, profiles: { web: 'A web app', api: 'An API' } };

test('AC1: the intake and discover skills bring each implicit formula, each value that changes over time and is not frozen, and each mark to be confirmed as a question or an assumption', () => {
  for (const f of ['skills/intake/SKILL.md', 'skills/discover/SKILL.md']) {
    const s = withQuality(f);
    for (const w of ['formula', 'changes over time', 'frozen', 'price in force on the day of', 'to be confirmed', 'TBD', 'a question or an assumption']) assert.ok(s.includes(w), `${f} says nothing of "${w}"`);
  }
  assert.match(read('skills/intake/SKILL.md'), /Before planning anything[\s\S]*the quality list[\s\S]*first batch[\s\S]*Then bring back to the owner/, 'the PRD\'s quality list comes in the first batch, before planning');
});

// The goals in the rules' format (R306): a table per set, an id, the goal, its target and how it is measured, a proposal and not a rule.
const TABLE = (set, rows) => `---\nlifecycle: evergreen\nset: ${set}\n---\n# Quality goals\n\n| Id | Zone | Goal | Target | Measured by |\n| :-- | :-- | :-- | :-- | :-- |\n${rows.map(r => `| ${r.join(' | ')} |`).join('\n')}\n`;
const GENERAL = TABLE('general', [['QG-1', 'proposal', 'How long its data is kept', '5 years', 'UAT, against the oldest records']]);
const WEB = TABLE('web', [['QG-W-1', 'proposal', 'People using it at the same time', 'up to 50', 'a load test before UAT']]);
const API = TABLE('api', [['QG-A-1', 'proposal', 'Calls answered at the same time', 'up to 100', 'a load test before UAT']]);

test('AC4: a library\'s quality goals in the rules\' format, the general table and the chosen profile\'s, reach the project with its standards; another profile\'s do not', () => {
  const d = tmp(); g(d, 'init -q'); put(d, { 'library.json': JSON.stringify(base), 'standards/general/quality-goals.md': GENERAL, 'standards/web/quality-goals.md': WEB, 'standards/api/quality-goals.md': API }); g(d, 'add -A'); g(d, 'commit -q -m v1');
  const p = tmp(); const r = run(['init', '--profile', 'web', '--library', d], p); assert.equal(r.status, 0, r.stderr);
  const got = f => fs.readFileSync(path.join(p, 'docs/standards', f), 'utf8');
  assert.equal(got('general/quality-goals.md'), GENERAL); assert.equal(got('web/quality-goals.md'), WEB);
  assert.ok(!fs.existsSync(path.join(p, 'docs/standards/api')), 'only the chosen profile\'s goals add to the general ones');
  assert.doesNotMatch(run(['init', '--questions', '--profile', 'web', '--library', d], tmp()).stdout, /Quality goals/, 'no program reads the tables: Buddy reads them as he reads the rules');
});

test('AC4: the library guide shows the goals\' table in the rules\' format, general and per profile, and library.json no longer carries them', () => {
  const guide = read('LIBRARY-GUIDE.md'); const sec = h => { const at = guide.indexOf(`\n## ${h}\n`); assert.ok(at >= 0, h); return guide.slice(at, guide.indexOf('\n## ', at + 1)); };
  const q = sec('The quality goals');
  for (const w of ['standards/general/quality-goals.md', 'standards/<profile>/quality-goals.md', 'add to the general ones', 'five at most', 'a number or a list', '`proposal`', 'citing the id']) assert.ok(q.includes(w), w);
  assert.match(q, /\| Id \| Zone \| Goal \| Target \| Measured by \|\n\| :-- \| :-- \| :-- \| :-- \| :-- \|\n\| QG-1 \| proposal \|/);
  assert.doesNotMatch(sec('library.json'), /quality_goals/);
});

const CTX = '---\nschema: buddy/context@0\ntitle: "x"\nupdated: 2026-01-01\n---\n# Business context\n\n## Risk appetite\n- Losing an order is costly. `human 2026-01-01`\n';
test('AC2: a quality goal goes into its own section of the business context, created the first time, assumed until the owner confirms it', () => {
  const a = addStatement(CTX, { section: 'Quality goals', statement: 'People using it at the same time: up to 50', assumed: true });
  assert.ok(a.added); assert.match(a.text, /\n## Quality goals\n- People using it at the same time: up to 50 `assumed`\n/);
  const b = addStatement(a.text, { section: 'quality goals', statement: 'Time it may be down: 4 hours a month', date: '2026-02-02' });
  assert.match(b.text, /## Quality goals\n- People using it at the same time: up to 50 `assumed`\n- Time it may be down: 4 hours a month `human 2026-02-02`\n/);
  assert.deepEqual(qualityLines(contextStatements(b.text.split('---\n').slice(2).join('---\n'))).map(s => s.origin), ['assumed', 'human']);
  assert.throws(() => addStatement(CTX, { section: 'Elsewhere', statement: 'x' }), /no section "Elsewhere" in the context/, 'only the quality section is created; any other unknown one is still refused');
  const es = CTX.replace('updated:', 'quality_section: Objetivos de calidad\nupdated:');   // a context kept in another language names its heading, as with risk_section
  const c = addStatement(es, { section: 'Objetivos de calidad', statement: 'Personas a la vez: hasta 50', assumed: true });
  assert.match(c.text, /## Objetivos de calidad\n- Personas a la vez: hasta 50 `assumed`/);
  assert.equal(qualityLines(contextStatements(c.text.split('---\n').slice(2).join('---\n')), { quality_section: 'Objetivos de calidad' }).length, 1);
  assert.ok(withQuality('skills/intake/SKILL.md').includes('five at most') && withQuality('skills/discover/SKILL.md').includes('five at most'));
  for (const f of ['skills/intake/SKILL.md', 'skills/discover/SKILL.md']) assert.ok(withQuality(f).includes('--section "Quality goals"'), f);
});

const G = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd, encoding: 'utf8', stdio: 'pipe' });
function delivered(context) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'qgm-')); G(d, 'init', '-q', '-b', 'main');
  fs.mkdirSync(path.join(d, 'docs')); fs.writeFileSync(path.join(d, 'README.md'), 'x\n'); if (context) fs.writeFileSync(path.join(d, 'docs/context.md'), context);
  G(d, 'add', '-A'); G(d, 'commit', '-qm', 'base');
  const m = startMilestone({ repo: d, title: 'First release', request: 'Readers keep a list', criteria: ['A reader saves a book'], excludes: ['Sharing'] }); toReady(d, m.id); moveSlice(d, m.id, 'building');
  const c = startSlice({ repo: d, title: 'Save books', request: 'Save books', criteria: ['It works'], excludes: ['Nothing else'], milestone: m.id });
  stepAddTo(d, c.id, 'Do it'); toReady(d, c.id); moveSlice(d, c.id, 'building'); stepSetIn(d, c.id, '1', true); howtoSet(d, c.id, 'AC1', { steps: 'Press Add', expect: 'It is there' }); moveSlice(d, c.id, 'delivered');
  return milestoneReview(d, m.id);
}
test('AC3: the milestone review lists the confirmed quality goals as what is measured before and during UAT, and marks one not confirmed yet', () => {
  const ctx = addStatement(addStatement(CTX, { section: 'Quality goals', statement: 'People using it at the same time: up to 50', date: '2026-02-02' }).text, { section: 'Quality goals', statement: 'Pages answer in under 2 seconds', assumed: true }).text;
  const t = delivered(ctx);
  assert.match(t, /What is measured before and during UAT, the quality goals of the business context:\n  - People using it at the same time: up to 50\n  - Pages answer in under 2 seconds \(not confirmed by you yet: confirm or correct it before UAT\)\n/);
  assert.doesNotMatch(delivered(CTX), /quality goals/, 'a project with no quality goals gets no such part');
  const s = withQuality('skills/milestone-review/SKILL.md'); assert.ok(s.includes('quality goals') && s.includes('test plan with the client') && s.includes('UAT'));
});

test('AC5: each quality goal the owner confirms is a line of its own section that cites the id of the library goal it comes from, general or of the profile', () => {
  for (const f of ['skills/intake/SKILL.md', 'skills/discover/SKILL.md']) {
    const t = withQuality(f); assert.ok(t.includes('docs/standards/general/quality-goals.md'), `${f} reads the general table`); assert.ok(t.includes('(<its id, such as QG-1>)'), `${f} cites the goal's id`);
  }
  assert.match(read(QUALITY), /plus the chosen profile's `docs\/standards\/<profile>\/quality-goals\.md`, whose goals add to the general ones/);
  assert.ok(read('skills/new-project/SKILL.md').includes('quality-goals.md'));
  const a = addStatement(CTX, { section: 'Quality goals', statement: 'How long its data is kept: 5 years (QG-1)', assumed: true }).text;
  const b = addStatement(a, { section: 'Quality goals', statement: 'People using it at the same time: up to 50 (QG-CF-1)', date: '2026-02-02' }).text;
  assert.deepEqual(qualityLines(contextStatements(b.split('---\n').slice(2).join('---\n'))).map(s => [s.text, s.origin]), [['How long its data is kept: 5 years (QG-1)', 'assumed'], ['People using it at the same time: up to 50 (QG-CF-1)', 'human']]);
  assert.match(delivered(b), /  - How long its data is kept: 5 years \(QG-1\) \(not confirmed by you yet[^\n]*\n  - People using it at the same time: up to 50 \(QG-CF-1\)\n/, 'the milestone review shows the id with each goal');
});
