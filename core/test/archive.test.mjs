import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync, execFileSync } from 'node:child_process';
import { startSlice, startMilestone, readSlice, archiveMilestones } from '../src/slicestore.mjs';
import { verify } from '../src/verify.mjs';
import { parseDocument } from '../src/frontmatter.mjs';
import { canonicalText } from '../src/slice.mjs';
import { loadBoard, boardText, boardHtml } from '../src/board.mjs';
import { buildIndex, indexText } from '../src/index.mjs';
import { ownerMinutes } from '../src/minutes.mjs';
import { digest } from '../src/digest.mjs';
import { fromBoard } from '../../panel/antigravity/src/view.js';

// Archiving accepted milestones in a batch with a note (R243, archive-milestones): progress counts only what is not archived; the archived stay visible, folded by batch.
const BUDDY = fileURLToPath(new URL('../bin/buddy.mjs', import.meta.url));
const NOW = '2026-12-02T12:00:00Z';
const git = (args, cwd) => execFileSync('git', args, { cwd, encoding: 'utf8' });
const buddy = (d, ...a) => spawnSync(process.execPath, [BUDDY, ...a, '--repo', d], { encoding: 'utf8', cwd: d });
const en = h => h.replace(/<span lang="en">(.*?)<\/span>/g, '$1').replace(/<span data-l="es">.*?<\/span>/g, '').replace(/<span data-l="en">(.*?)<\/span>/g, '$1');
let tick = 0; const clock = () => () => new Date(Date.UTC(2026, 10, 30, 12, 0, tick++));
const goal = { criteria: ['Works'], excludes: ['Nothing beyond the criteria above'] };
// A record set to accepted by hand: what the program would have written after the owner's acceptance.
const accept = (d, id) => { const s = readSlice(d, id); const doc = parseDocument(fs.readFileSync(s.file, 'utf8'));
  fs.writeFileSync(s.file, canonicalText({ ...doc.data, status: 'accepted', accepted: { by: 'owner', at: '2026-12-01T10:00:00Z', channel: 'cli', assurance: 'recorded' } }, doc.body)); };
// Two accepted milestones (v1 with two changes, v2 with one), one being built (v3, one change building, one refining), in a git repository.
function fixture() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'arch-')); fs.mkdirSync(path.join(d, 'docs'));
  git(['init', '-q'], d); git(['config', 'user.email', 't@example.com'], d); git(['config', 'user.name', 'T'], d); git(['config', 'core.hooksPath', '.nohooks'], d);
  for (const [name, title] of [['v1', 'Version 1'], ['v2', 'Version 2'], ['v3', 'Version 3']]) startMilestone({ repo: d, title, name, request: `Ship ${title}`, ...goal, now: clock() });
  for (const [name, m] of [['save-books', 'v1'], ['list-books', 'v1'], ['sort-books', 'v2'], ['share-list', 'v3'], ['print-list', 'v3']]) startSlice({ repo: d, title: name.replace('-', ' '), name, request: 'r', milestone: m, ...goal, now: clock() });
  for (const id of ['save-books', 'list-books', 'sort-books', 'v1', 'v2']) accept(d, id);
  const s = readSlice(d, 'share-list'); const doc = parseDocument(fs.readFileSync(s.file, 'utf8')); fs.writeFileSync(s.file, canonicalText({ ...doc.data, status: 'building' }, doc.body));
  const m = readSlice(d, 'v3'); const md = parseDocument(fs.readFileSync(m.file, 'utf8')); fs.writeFileSync(m.file, canonicalText({ ...md.data, status: 'building' }, md.body));
  git(['add', '.'], d); git(['commit', '-qm', 'chore: start'], d);
  return d;
}
const problems = d => verify([path.join(d, 'docs')], { canonical: true }).problems.map(p => `${path.relative(d, p.file)}: ${p.where}: ${p.message}`);

test('buddy milestone archive marks the accepted milestones in their own records with one batch, its note and date, and commits them at once', () => {
  const d = fixture(); const before = readSlice(d, 'v1').file;
  const r = buddy(d, 'milestone', 'archive', 'v1', 'v2', '--note', 'released', '--by', 'owner'); assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /archived Version 1 \[v1\], Version 2 \[v2\] in batch 1: released/);
  for (const id of ['v1', 'v2']) { const s = readSlice(d, id); assert.equal(s.data.status, 'accepted'); assert.deepEqual(s.data.archived, { batch: 1, note: 'released', at: s.data.archived.at, by: 'owner' }); assert.match(s.data.archived.at, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/); }
  assert.equal(readSlice(d, 'v1').file, before);   // no folder moves: the links keep pointing at them
  assert.deepEqual(problems(d), []);
  assert.equal(git(['log', '-1', '--format=%s'], d).trim(), "chore: record the owner's archiving of the milestones v1, v2 (batch 1)");
  assert.deepEqual(git(['show', '--name-only', '--format=', 'HEAD'], d).trim().split('\n').sort(), ['docs/buddy/milestones/2026-11-30-v1/milestone.md', 'docs/buddy/milestones/2026-11-30-v2/milestone.md']);
  // an archived milestone is not archived again
  assert.match(buddy(d, 'milestone', 'archive', 'v1', '--note', 'again', '--by', 'owner').stderr, /Version 1 \[v1\] is already archived \(batch 1: released\)/);
});

test('a milestone that is not accepted cannot be archived: refused naming it, and nothing of the batch is written', () => {
  const d = fixture();
  const r = buddy(d, 'milestone', 'archive', 'v1', 'v3', '--note', 'released', '--by', 'owner'); assert.notEqual(r.status, 0);
  assert.match(r.stderr, /Version 3 \[v3\] is building: only an accepted milestone is archived, and it is not accepted yet/);
  assert.equal(readSlice(d, 'v1').data.archived, undefined); assert.equal(git(['status', '--porcelain'], d).trim(), '');
  assert.throws(() => archiveMilestones(d, ['save-books'], { note: 'x', by: 'owner' }), /save books \[save-books\] is not a milestone/);
  assert.throws(() => archiveMilestones(d, ['v1'], { note: 'x' }), /only the Product Owner archives milestones \(--by owner\)/);
  assert.throws(() => archiveMilestones(d, ['v1'], { note: ' ', by: 'owner' }), /say why they are archived/);
  assert.throws(() => archiveMilestones(d, [], { note: 'x', by: 'owner' }), /name the milestones/);
});

test('the board, its page, the panels, the index and the minutes count only what is not archived; the archived stay visible, folded by batch', () => {
  const d = fixture(); archiveMilestones(d, ['v1'], { note: 'went to production', by: 'owner', now: () => new Date('2026-12-01T12:00:00Z') });
  archiveMilestones(d, ['v2'], { note: 'second release', by: 'owner', now: () => new Date('2026-12-02T09:00:00Z') });
  const b = loadBoard(d, NOW);
  assert.deepEqual(b.milestones.map(m => m.id), ['v3']);
  assert.deepEqual(b.slices.map(r => r.id).sort(), ['print-list', 'share-list']);
  assert.deepEqual(b.archived.map(a => [a.batch, a.note, a.at, a.milestones.map(m => m.id), a.changes]), [[1, 'went to production', '2026-12-01T12:00:00Z', ['v1'], 2], [2, 'second release', '2026-12-02T09:00:00Z', ['v2'], 1]]);
  assert.deepEqual(b.archived[0].milestones[0].list.map(c => c.id), ['save-books', 'list-books']);
  // the board's text: no MILESTONE line for the archived, one folded line per batch
  const t = boardText(b); assert.doesNotMatch(t, /MILESTONE {2}v1|MILESTONE {2}v2/); assert.match(t, /MILESTONE {2}v3/);
  assert.match(t, /ARCHIVED {2}batch 1 · 2026-12-01 · went to production · 1 milestone, 2 changes: Version 1 \[v1\]/);
  assert.match(t, /ARCHIVED {2}batch 2 · 2026-12-02 · second release · 1 milestone, 1 change: Version 2 \[v2\]/);
  // the page: the overall bar counts v3 only; each batch folded, with its note, date, milestones, their changes and what it cost
  const h = en(boardHtml(b, { minutes: { milestones: [{ id: 'v1', asked: 3, waited_minutes: 90 }, { id: 'v3', asked: 1, waited_minutes: 5 }] } }));
  assert.match(h, /<td class="name">Version 3<\/td><td>[^\n]*?<\/td><td class="n">1 of 2<\/td><td class="n">1 of 2<\/td>/);   // the table of stages counts v3's changes only
  assert.doesNotMatch(h, /<td class="name">Version 1<\/td>/);
  assert.match(h, /<details class="fold arch"><summary><b>Archived: went to production<\/b> <span class="meta"><time datetime="2026-12-01T12:00:00Z">2026-12-01<\/time> · 1 milestone · 2 changes · you were asked 3 times; it waited for you 1 h 30 min<\/span><\/summary>/);
  assert.match(h, /<details class="fold arch"><summary><b>Archived: second release<\/b>.*?1 change<\/span>/);
  assert.match(h, /<h3>Version 1<\/h3><ul class="l"><li class="item done"><b>save books<\/b>/);
  // the panels read the board's JSON: the archived milestones are not in it as milestones
  assert.equal(fromBoard(JSON.parse(JSON.stringify(b)), 'en').milestone.id, 'v3');
  // the index keeps them, marked; its totals say how many are archived
  const x = buildIndex(d); assert.deepEqual(x.milestones.map(m => [m.id, m.archived?.batch ?? null]), [['v1', 1], ['v2', 2], ['v3', null]]);
  assert.match(indexText(x), /index: 3 milestone\(s\) \(2 archived\), 5 change\(s\)/);
  // the owner's minutes leave the archived out, unless asked for one of them; the digest the same
  assert.equal(ownerMinutes(d).changes.some(c => ['v1', 'v2'].includes(c.milestone)), false);
  assert.deepEqual(ownerMinutes(d, { only: 'v1' }).changes.map(c => c.id).sort(), ['list-books', 'save-books']);
  assert.deepEqual(digest(d, NOW).changed.map(c => c.id).sort(), ['print-list', 'share-list']);
});

test('the board without archived milestones has no archived section', () => {
  const d = fixture(); const b = loadBoard(d, NOW);
  assert.deepEqual(b.archived, []); assert.deepEqual(b.milestones.map(m => m.id), ['v1', 'v2', 'v3']);
  assert.doesNotMatch(boardText(b), /ARCHIVED/); assert.doesNotMatch(boardHtml(b), /class="fold arch"/);
});
