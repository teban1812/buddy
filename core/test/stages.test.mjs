import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { startSlice, startMilestone } from '../src/slicestore.mjs';
import { loadBoard, boardText, boardHtml, stagesText, STAGE_WORDS } from '../src/board.mjs';
import { digest, digestText } from '../src/digest.mjs';
import { milestoneText, STAGE_WORDS as PANEL_WORDS, waitsOf, isLong } from '../../panel/claude/hooks/words.js';
import { fromBoard } from '../../panel/antigravity/src/view.js';

// Each milestone in its stages, from the records (show-three-stages-from-records): the board counts a milestone's changes, and the backlog's, in four stages
// from the states Buddy records (A1), says how long each open change has been in its stage (AC2), and every surface shows the board's own counts (AC3, A2).
const goal = { criteria: ['Works'], excludes: ['Nothing beyond the criteria above'] };
const at = t => () => new Date(t);
const G = (d, when, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: d, stdio: 'pipe', env: { ...process.env, GIT_AUTHOR_DATE: when, GIT_COMMITTER_DATE: when } });
const repo = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'stages-')); fs.mkdirSync(path.join(d, 'docs')); execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: d }); return d; };
// A record's state written as the program writes it, and committed at `when`: the history the board reads.
const set = (d, rec, status, when) => { fs.writeFileSync(rec.file, fs.readFileSync(rec.file, 'utf8').replace(/^status: .*$/m, `status: ${status}`).replace(/^updated: .*$/m, `updated: ${when}`)); G(d, when, 'add', '-A'); G(d, when, 'commit', '-qm', `chore: ${status}`); };

// Eight changes in a milestone, one in each state, two in pieces; the abandoned one is not counted. Two changes of no milestone.
function eight() {
  const d = repo(); const T = '2026-12-01T10:00:00Z';
  const m = startMilestone({ repo: d, title: 'First release', name: 'mvp', request: 'r', ...goal, now: at(T) });
  const c = (title, extra = {}) => startSlice({ repo: d, title, request: 'r', ...goal, now: at(T), ...extra });
  const ms = { milestone: m.id };
  const rs = { refining: c('Define', ms), ready: c('Ready one', ms), building: c('Build', ms), blocked: c('Stuck', ms), rework: c('Sent back', ms), delivered: c('Built one', ms), accepted: c('Done one', ms), abandoned: c('Dropped', ms) };
  const parts = c('In pieces', ms); const p1 = c('Piece one', { inChange: parts.id }); const p2 = c('Piece two', { inChange: parts.id });   // all pieces delivered: built, not accepted
  const loose = [c('Loose fix', { kind: 'fix' }), c('Loose done', { kind: 'fix' })];
  G(d, T, 'add', '-A'); G(d, T, 'commit', '-qm', 'chore: records');
  for (const [st, r] of Object.entries(rs)) if (st !== 'refining') set(d, r, st, '2026-12-02T10:00:00Z');
  for (const p of [p1, p2]) set(d, p, 'delivered', '2026-12-03T10:00:00Z');
  set(d, loose[1], 'accepted', '2026-12-04T10:00:00Z');
  return { d, m };
}
const NOW = '2026-12-09T10:00:00Z';

test('AC1, the example that meets it: each milestone, and the work of no milestone in one more row, shows its changes in the four stages as counts such as 3 of 8', () => {
  const { d, m } = eight(); const b = loadBoard(d, NOW);
  // in specification: being defined or ready; in development: being built, blocked or sent back; built: delivered (or all its pieces); done: accepted; the abandoned one is not counted
  assert.deepEqual(b.milestones.find(x => x.id === m.id).stages, { spec: 2, dev: 3, built: 2, done: 1, total: 8 });
  assert.deepEqual(b.backlog_stages, { spec: 1, dev: 0, built: 0, done: 1, total: 2 });
  const line = '2 of 8 in specification · 3 of 8 in development · 2 of 8 built, not accepted · 1 of 8 in verification or done';
  const text = boardText(b);
  assert.ok(text.includes(`MILESTONE  ${m.id}  First release  · refining\n  ${line}\n`));
  assert.ok(text.includes('BACKLOG  2 change(s) of no milestone\n  1 of 2 in specification · 0 of 2 in development · 0 of 2 built, not accepted · 1 of 2 in verification or done\n'));
  const page = boardHtml(b);
  assert.match(page, /<td class="name"><span lang="en">First release<\/span><\/td><td>[^]*?<\/td><td class="n">[^]*?2 of 8[^]*?<\/td><td class="n">[^]*?3 of 8[^]*?<\/td><td class="n">[^]*?2 of 8[^]*?<\/td><td class="n">[^]*?1 of 8/);
  assert.match(page, /Changes of no milestone[^]*?<td class="n">[^]*?1 of 2[^]*?<\/td><td class="n">[^]*?0 of 2/);
});

test('AC1, the example that does not meet it: no percentage anywhere on the board, its page or the digest', () => {
  const { d } = eight(); const b = loadBoard(d, NOW);
  const visible = h => h.replace(/<style>[^]*?<\/style>|<script>[^]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
  const table = visible(boardHtml(b).match(/Progress by milestone[^]*?<\/section>/)[0]); const dg = digestText(digest(d, NOW)).split('Where each milestone stands')[1].split('\n\n')[0];
  for (const t of [boardText(b), table, dg]) { assert.doesNotMatch(t, /\d+ ?%/); assert.match(t, /2 of 8/); }   // the work mix keeps its shares; where a milestone stands is never one
});

test('AC2: each open change says how long it has been in its stage, since it last moved into it, not since its record last changed; nothing forecasts an end', () => {
  const d = repo(); const r = startSlice({ repo: d, title: 'Save books', request: 'r', ...goal, now: at('2026-12-01T10:00:00Z') });
  G(d, '2026-12-01T10:00:00Z', 'add', '-A'); G(d, '2026-12-01T10:00:00Z', 'commit', '-qm', 'chore: open');
  set(d, r, 'ready', '2026-12-03T10:00:00Z');   // ready is still in specification: the stage did not change
  let row = loadBoard(d, NOW).slices[0]; assert.equal(row.stage, 'spec'); assert.equal(row.stage_since, '2026-12-01T10:00:00Z');
  assert.match(boardText(loadBoard(d, NOW)), /Save books  · 6 d  · in specification for 8 d\n/);
  set(d, r, 'building', '2026-12-05T10:00:00Z');
  fs.writeFileSync(r.file, fs.readFileSync(r.file, 'utf8').replace(/^updated: .*$/m, 'updated: 2026-12-08T10:00:00Z')); G(d, '2026-12-08T10:00:00Z', 'commit', '-qam', 'docs: tick a step');   // a later edit is not a move
  const b = loadBoard(d, NOW); row = b.slices[0];
  assert.equal(row.stage, 'dev'); assert.equal(row.stage_since, '2026-12-05T10:00:00Z');
  assert.match(boardText(b), /Save books  · 24 h  · in development for 4 d  no Dev registered\n/);
  assert.match(boardHtml(b), /4 d in this stage/); assert.match(boardHtml(b), /4 d en esta etapa/);
  assert.doesNotMatch(boardText(b), /expected|forecast|until|by \d{4}-/);
  set(d, r, 'accepted', '2026-12-08T12:00:00Z');   // a closed change has no stage time
  assert.equal(loadBoard(d, NOW).slices[0].stage_since, undefined); assert.doesNotMatch(boardText(loadBoard(d, NOW)), / for \d+ [hd]/);
});

test('AC3: the board text, its page, the digest and both panels show the same counts, from the board\'s data', () => {
  const { d, m } = eight(); const b = loadBoard(d, NOW); const s = b.milestones.find(x => x.id === m.id).stages;
  const line = stagesText(s);
  assert.ok(boardText(b).includes(`  ${line}\n`));
  assert.ok(boardHtml(b).includes(line) && boardHtml(b).includes(stagesText(s, 'es')), 'the milestone\'s card on the page');
  const dg = digestText(digest(d, NOW)); assert.ok(dg.includes(`milestone First release [${m.id}]: ${line}`)); assert.ok(dg.includes(`no milestone: ${stagesText(b.backlog_stages)}`));
  const json = JSON.parse(JSON.stringify(b));   // the panels read `buddy board --json`; register.tsx reads it as view.js does (core/test/panelantigravity.test.mjs)
  for (const l of ['en', 'es']) assert.deepEqual(fromBoard(json, l).milestone.stages, s);   // the panels word them as one sentence (order-panel-by-what-waits, AC5)
  assert.deepEqual(fromBoard(json, 'en').milestone.groups, { done: 1, owner: 2, agent: 3, define: 2 }, 'the bar is drawn from the same counts');
});

test('AC3: the panels word the stages as core does (their copy of the words is the same)', () => {
  const s = { spec: 3, dev: 1, built: 0, done: 4, total: 8 };
  for (const l of ['en', 'es']) { assert.deepEqual(PANEL_WORDS[l], STAGE_WORDS[l]); for (const k of ['spec', 'dev', 'done']) assert.ok(milestoneText(s, l).includes(`${s[k]} ${STAGE_WORDS[l][k]}`) === s[k] > 0, k); }
  assert.equal(stagesText(s), '3 of 8 in specification · 1 of 8 in development · 0 of 8 built, not accepted · 4 of 8 in verification or done');
});

test('A2: the panels count a group of changes from the board\'s data, not from the words of its line', () => {
  const d = repo(); const m = startMilestone({ repo: d, title: 'First release', name: 'mvp', request: 'r', ...goal, now: at('2026-12-01T10:00:00Z') });
  for (const t of ['One', 'Two', 'Three', 'Four']) { const r = startSlice({ repo: d, title: t, request: 'r', ...goal, milestone: m.id, now: at('2026-12-01T10:00:00Z') }); fs.writeFileSync(r.file, fs.readFileSync(r.file, 'utf8').replace(/^status: .*$/m, 'status: delivered')); }
  const g = loadBoard(d, NOW).view.find(w => w.ref === m.id);
  const count = view => waitsOf({ view }).changes;
  assert.equal(g.count, 4); assert.equal(count([g]), 4); assert.equal(isLong(waitsOf({ view: [g] })), true);
  const reworded = { ...g, text: 'First release: four changes are ready for you to try' };   // a line reworded tomorrow still counts the same
  assert.equal(count([reworded]), 4);
  assert.equal(fromBoard(JSON.parse(JSON.stringify({ ...loadBoard(d, NOW), view: [reworded] })), 'en').waits.changes, 4, 'the panel keeps the count when it reads the board');
});
