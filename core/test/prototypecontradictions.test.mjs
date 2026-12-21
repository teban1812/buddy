import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { startSlice, readSlice, screensAdd } from '../src/slicestore.mjs';
import { draftManifest, readManifest, confirmManifest, manifestProblems, manifestCard, screensBrief, MANIFEST } from '../src/prototype.mjs';
import { loadBoard } from '../src/board.mjs';
import { draftOf, writeReading } from './_reading.helper.mjs';
import { toReady } from './_ready.helper.mjs';

// raise-prototype-contradictions: the owner does not approve the prototype's reading; Buddy raises what contradicts and what is doubtful and costly.
const CORE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const BIN = path.join(CORE, 'bin', 'buddy.mjs');
const HTML = `<section id="list"><h1>Reading list</h1><a href="#add">Add one</a></section><section id="add"><h2>Add a book</h2><a href="#list">Back</a></section>`;
const read = (...p) => fs.readFileSync(path.join(CORE, ...p), 'utf8');
function project() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pc-')); fs.mkdirSync(path.join(d, 'docs/inputs/prototype'), { recursive: true }); fs.writeFileSync(path.join(d, 'docs/inputs/prototype/index.html'), HTML);
  writeReading(d, HTML); fs.writeFileSync(path.join(d, MANIFEST), draftManifest(draftOf(HTML), { date: '2026-12-01' })); return d;
}
const change = d => startSlice({ repo: d, title: 'List books', request: 'r', criteria: ['Works'], excludes: ['Nothing beyond the criteria above'] });

test('AC1 meets: a change covering a screen nobody confirmed is made ready, with no word about confirming', () => {
  const d = project(); assert.ok(readManifest(path.join(d, MANIFEST)).screens.every(s => s.origin !== 'human'));
  const c = change(d); screensAdd(d, c.id, ['list', 'add']); toReady(d, c.id); assert.equal(readSlice(d, c.id).data.status, 'ready');
});
test('AC1 does not meet: the board shows no stage while the manifest is only Buddy\'s reading, and shows it again when the prototype changed (Buddy redraws, the owner confirms nothing)', () => {
  const d = project(); fs.mkdirSync(path.join(d, 'docs/discovery'), { recursive: true }); fs.writeFileSync(path.join(d, 'docs/discovery/brief.md'), '# Brief\n');   // a discovery that handed the prototype over
  assert.equal(loadBoard(d, new Date('2026-12-02T00:00:00Z')).discovery, null);
  fs.writeFileSync(path.join(d, 'docs/inputs/prototype/index.html'), HTML + '<p>new</p>');
  const p = manifestProblems(d).problems.join('\n'); assert.match(p, /the prototype changed since the manifest was drafted.*run `buddy prototype draft` again/); assert.doesNotMatch(p, /prototype confirm|not confirmed/);
  assert.equal(loadBoard(d, new Date('2026-12-02T00:00:00Z')).discovery, 3);
});
test('AC1: nothing asks the owner to confirm: the check passes with unconfirmed screens, the card says he need not approve, the draft says it is Buddy\'s reading', () => {
  const d = project(); const r = spawnSync(process.execPath, [BIN, 'prototype', 'check', '--repo', d], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); assert.doesNotMatch(r.stdout + r.stderr, /not confirmed/);
  const card = manifestCard(readManifest(path.join(d, MANIFEST))); assert.match(card, /You do not need to approve it/); assert.doesNotMatch(card, /Reply "ok"|until you say so/);
  assert.match(fs.readFileSync(path.join(d, MANIFEST), 'utf8'), /Buddy's own reading/);
});
test('A2: lines an owner confirmed in an earlier project are kept when the manifest is drafted again', () => {
  const d = project(); const f = path.join(d, MANIFEST); const m = readManifest(f);
  fs.writeFileSync(f, confirmManifest(fs.readFileSync(f, 'utf8'), { lines: [m.screens[0].line], date: '2026-11-02' }).text);
  fs.writeFileSync(f, draftManifest(draftOf(HTML), { existing: fs.readFileSync(f, 'utf8'), date: '2026-12-02' }));
  const again = readManifest(f).screens; assert.equal(again[0].origin, 'human'); assert.equal(again[0].date, '2026-11-02'); assert.notEqual(again[1].origin, 'human');
});
test('AC4: Dev and the reviewer get the same brief of the screens, with Buddy\'s reading shown as his, not as confirmed', () => {
  const d = project(); const b = screensBrief(d, ['list']); assert.match(b.text, /Manifest: `list` Reading list .*\[Buddy's reading\]/); assert.match(b.text, /Goes to: add/);
});
test('AC2, AC3, AC5: Buddy\'s instructions say the owner does not approve his reading, contradictions are questions blocking only their criterion, neither document wins, and a costly doubt is an assumption', () => {
  const t = read('agents', 'buddy.md').replace(/\s+/g, ' ');
  assert.match(t, /does not approve (your|his) reading/i); assert.match(t, /neither (the prototype nor the PRD|document) wins by default/i);
  assert.match(t, /contradiction[^.]*blocks only the criterion it touches/i); assert.match(t, /costly[^.]*announce[^.]*assumption/i);
});
test('AC2, AC3, AC5: the intake skill says what Buddy compares, how a contradiction is raised, and how a costly doubt is announced', () => {
  const t = read('skills', 'intake', 'SKILL.md').replace(/\s+/g, ' ');
  assert.match(t, /does not approve/i); assert.doesNotMatch(t, /Have the owner confirm it, line by line|prototype confirm --all/);
  assert.match(t, /Compare it with the PRD yourself/); assert.match(t, /neither (the prototype nor the PRD|document) wins by default/i);
  assert.match(t, /blocks only that criterion/i); assert.match(t, /risk appetite/i); assert.match(t, /if he says nothing it stands/i);
});
