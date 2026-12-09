import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startSlice, startMilestone, moveSlice, stepAddTo, stepSetIn, readSlice, howtoSet, acceptCard } from '../src/slicestore.mjs';
import { tryLineWarnings } from '../src/plainwords.mjs';
import { resumeBrief, briefText } from '../src/resume.mjs';
import { reviewInputs, reviewerPrompt } from '../src/checkpoint.mjs';
import { loadBoard, boardText, boardHtml } from '../src/board.mjs';
import { milestoneReview } from '../src/review.mjs';
import { validate } from '../src/jsonschema-lite.mjs';
import { toReady } from './_ready.helper.mjs';

// How to try a change is written in the owner's terms (write-try-lines-in-owners-terms): a warning, Dev's evidence apart, the reviewer's finding.
const G = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd, encoding: 'utf8', stdio: 'pipe' });
const BUDDY = fileURLToPath(new URL('../bin/buddy.mjs', import.meta.url));
function repo() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'to-')); G(d, 'init', '-q', '-b', 'main');
  fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ name: 'x', scripts: { validate: 'node -e "0"' } })); fs.mkdirSync(path.join(d, 'docs')); fs.writeFileSync(path.join(d, 'README.md'), 'x\n'); G(d, 'add', '-A'); G(d, 'commit', '-qm', 'base');
  return d;
}
const EV = 'node --test core/test/save.test.mjs passes; row in the books table of the database';
function delivered() {
  const d = repo(); const m = startMilestone({ repo: d, title: 'First release', request: 'Readers keep books', criteria: ['A reader saves a book'], excludes: ['Sharing'] }); toReady(d, m.id); moveSlice(d, m.id, 'building');
  const c = startSlice({ repo: d, title: 'Save books', request: 'Readers keep books', criteria: ['A reader saves a book'], excludes: ['Nothing beyond the criteria above'], milestone: m.id });
  stepAddTo(d, c.id, 'Do it'); howtoSet(d, c.id, 'AC1', { steps: 'Open the list and press Add', expect: 'The book is in the list', evidence: EV }); toReady(d, c.id); moveSlice(d, c.id, 'building'); stepSetIn(d, c.id, '1', true);
  return { d, m, c };
}

test('AC1: a line that names a command, a test, a table or a path is warned, with what to write instead, and still saved', () => {
  assert.deepEqual(tryLineWarnings('Press Add and type a title'), []);
  assert.deepEqual(tryLineWarnings('The book is in the list'), []);
  const kinds = t => tryLineWarnings(t).map(w => w.kind);
  assert.deepEqual(kinds('Run npm run validate'), ['command']);
  assert.deepEqual(kinds('Open docs/buddy/requests.md'), ['path']);
  assert.ok(kinds('Run the save tests and read the result').includes('test'));
  assert.ok(kinds('Open the books table in the database').includes('table'));
  const d = repo(); const c = startSlice({ repo: d, title: 'Save books', request: 'r', criteria: ['A reader saves a book'], excludes: ['Nothing beyond the criteria above'] });
  const r = howtoSet(d, c.id, 'AC1', { steps: 'Run npm run validate', expect: 'It passes' });
  assert.equal(r.warnings.length, 1); assert.equal(readSlice(d, c.id).data.howto[0].steps, 'Run npm run validate');
  const out = execFileSync('node', [BUDDY, 'slice', 'try', 'set', c.id, 'AC1', '--steps', 'Open the books table in the database', '--expect', 'A row appears'], { cwd: d, encoding: 'utf8' });
  assert.match(out, /is written\nBut it names what the owner does not use \(a table of the database/); assert.match(out, /a screen or with Buddy[^\n]*what he sees/);
  assert.doesNotMatch(execFileSync('node', [BUDDY, 'slice', 'try', 'set', c.id, 'AC1', '--steps', 'Press Add', '--expect', 'The book is listed'], { cwd: d, encoding: 'utf8' }), /But it names/);
});

test('AC2: the evidence is kept on the entry, survives setting the line again, is allowed by the schema, and reaches Dev and the reviewer', () => {
  const { d, c } = delivered();
  howtoSet(d, c.id, 'AC1', { steps: 'Open the list and press Add, then reload', expect: 'The book is in the list' });
  const h = readSlice(d, c.id).data.howto[0]; assert.equal(h.evidence, EV);
  const schema = JSON.parse(fs.readFileSync(new URL('../schemas/slice.schema.json', import.meta.url), 'utf8'));
  assert.ok(schema.properties.howto.items.properties.evidence);
  const t = briefText(resumeBrief(d, c.id, Date.now())); assert.ok(t.includes(EV));
  const p = reviewerPrompt('req', 'diff', { agent: true, given: reviewInputs(d, readSlice(d, c.id).data) }); assert.ok(p.includes(EV));
});

test('AC2: the evidence is nowhere the owner reads: the board, the summary to accept, the milestone review script', () => {
  const { d, m, c } = delivered(); moveSlice(d, c.id, 'delivered');
  const b = loadBoard(d, new Date().toISOString());
  for (const [what, text] of [['board json', JSON.stringify(b)], ['board text', boardText(b)], ['board page', boardHtml(b)], ['summary to accept', acceptCard(d, c.id)], ['review script', milestoneReview(d, m.id)]]) {
    assert.ok(!text.includes('books table') && !text.includes('core/test/save'), `${what} shows the evidence`);
  }
  assert.match(milestoneReview(d, m.id), /Open the list and press Add/);
});

test('AC3: the reviewer is told a line naming a test, a table, a command or a path is a problem with it', () => {
  const { d, c } = delivered();
  const p = reviewerPrompt('req', 'diff', { agent: true, given: reviewInputs(d, readSlice(d, c.id).data) });
  assert.match(p, /names a test, a table, a command or a file path is a howto_problem/); assert.match(p, /"howto_problems"/);
});
