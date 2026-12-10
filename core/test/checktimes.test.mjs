import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkTimes, checkTimesText, TIME_WORDS, writeEvidence, evidenceName, currentEnvironment } from '../src/evidence.mjs';
import { startSlice, startMilestone, changeDirOf } from '../src/slicestore.mjs';
import { loadBoard, boardText, boardHtml } from '../src/board.mjs';
import { digest, digestText } from '../src/digest.mjs';
import { setup, run, again, clean, G } from './_checkpointslice.helper.mjs';
import { checksText, checksLine, TIME_WORDS as PANEL_WORDS } from '../../panel/claude/hooks/words.js';
import { fromBoard } from '../../panel/antigravity/src/view.js';

// How long each part of a change's check took (measure-check-times): measured by the checkpoint, kept in its evidence, shown on the board, the digest and both panels.
const WINDOWS = { platform: 'win32', node: 'v22.0.0' };
const ev = (seconds, extra = {}) => ({ when: '2026-12-09T10:00:00.000Z', environment: WINDOWS, times: seconds, ...extra });

test('AC1, the example that meets it: a check whose tests took 22 minutes, the reviewer 6 and the scan 1 shows each part, the total and the machine', () => {
  const one = ev({ validate: { seconds: 1320 }, scan: { seconds: 60 }, reviewer: { seconds: 360 }, total: { seconds: 1740 } });
  assert.equal(checkTimesText(checkTimes([one])), 'tests 22 min, reviewer 6 min, scan 1 min, total 29 min, Windows');
});

test('AC1, the example that does not meet it: the checkpoint never records only the whole; it times each part itself and names the machine', () => {
  const { d, id } = setup();
  let t = 0; const reviewer = () => { t += 6 * 60_000; return clean(); };   // the reviewer takes 6 minutes on the program's own clock
  const r = run(d, id, { review: reviewer, clock: () => t });
  const times = r.evidence.times;
  assert.deepEqual(Object.keys(times).sort(), ['reviewer', 'scan', 'total', 'validate']);
  assert.equal(times.reviewer.seconds, 360); assert.equal(times.total.seconds, 360);
  assert.equal(typeof times.validate.seconds, 'number'); assert.equal(typeof times.scan.seconds, 'number');
  assert.deepEqual(r.evidence.environment, currentEnvironment());
  const machine = { win32: 'Windows', darwin: 'macOS', linux: 'Linux' }[process.platform] ?? process.platform;
  assert.match(r.text, new RegExp(`time: reviewer 6 min, tests 0 min, scan 0 min, total 6 min, ${machine}`));
});

test('AC1: a validate that fails and passes on its one rerun shows the rerun apart', () => {
  const { d, id } = setup();
  fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ name: 'x', scripts: { validate: `node -e "const f='.git/once';if(!require('fs').existsSync(f)){require('fs').writeFileSync(f,'');process.exit(1)}"` } }));
  G(d, 'add', 'package.json'); G(d, 'commit', '-qm', 'chore: a validate that fails once');
  const r = run(d, id);
  assert.ok(r.evidence.validate_rerun); assert.equal(typeof r.evidence.times.rerun.seconds, 'number');
  assert.match(checkTimesText(checkTimes([r.evidence])), /tests rerun/);
});

test('AC3: a check of the same code reuses the tests and the reviewer: 0 minutes each, and it says they were reused', () => {
  const { d, id } = setup();
  run(d, id); again(d, id); const second = run(d, id, { id: 'second' });
  assert.deepEqual(second.evidence.times.validate, { seconds: 0, reused: true });
  assert.deepEqual(second.evidence.times.reviewer, { seconds: 0, reused: true });
  assert.match(second.text, /tests 0 min \(reused\)/); assert.match(second.text, /reviewer 0 min \(reused\)/);
});

test('A2: a check made before this change shows as not measured, never as zero, and stays out of the sums; the slowest part comes first', () => {
  const t = checkTimes([ev({ validate: { seconds: 600 }, scan: { seconds: 30 }, reviewer: { seconds: 900 }, total: { seconds: 1530 } }), { when: '2026-12-01T10:00:00Z', environment: WINDOWS }]);
  assert.equal(t.measured, 1); assert.equal(t.not_measured, 1); assert.equal(t.machines[0].minutes, 25.5);
  assert.equal(checkTimesText(t), 'reviewer 15 min, tests 10 min, scan 0.5 min, total 25.5 min, Windows; 1 check not measured');
  assert.equal(checkTimesText(checkTimes([{ when: 'x' }])), '1 check not measured');
});

test('AC2: a milestone shows where its checks went by part and by machine, slowest first, with the same numbers on the board, the digest and both panels', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ct-')); G(d, 'init', '-q', '-b', 'main'); fs.mkdirSync(path.join(d, 'docs'));
  const goal = { criteria: ['Works'], excludes: ['Nothing beyond the criteria above'] };
  const m = startMilestone({ repo: d, title: 'First release', name: 'mvp', request: 'r', ...goal });
  const a = startSlice({ repo: d, title: 'Save books', request: 'r', milestone: m.id, ...goal }), b = startSlice({ repo: d, title: 'Sort books', request: 'r', milestone: m.id, ...goal });
  const keep = (id, e, n) => { const dir = path.join(changeDirOf(d, id), 'evidence'); fs.mkdirSync(dir, { recursive: true }); writeEvidence(path.join(dir, evidenceName(`2026-12-09T10:00:0${n}Z`, id, 'run')), { ...e, slice: id }); };
  keep(a.id, ev({ validate: { seconds: 1320 }, scan: { seconds: 60 }, reviewer: { seconds: 360 }, total: { seconds: 1740 } }), 1);
  keep(b.id, ev({ validate: { seconds: 0, reused: true }, scan: { seconds: 60 }, reviewer: { seconds: 420 }, total: { seconds: 480 } }), 2);
  keep(b.id, ev({ validate: { seconds: 120 }, scan: { seconds: 6 }, total: { seconds: 126 } }, { environment: { platform: 'darwin', node: 'v22.0.0' } }), 3);
  keep(b.id, { when: '2026-12-01T10:00:00Z', environment: WINDOWS }, 4);
  const now = '2026-12-09T12:00:00Z', board = loadBoard(d, now);
  const line = 'tests 22 min (reused in 1 of 2 checks), reviewer 13 min, scan 2 min, total 37 min, Windows, 2 checks; tests 2 min, scan 0.1 min, total 2.1 min, macOS; 1 check not measured';
  const ms = board.milestones.find(x => x.id === m.id);
  assert.equal(checkTimesText(ms.check_times), line);
  assert.ok(boardText(board).includes(`  check time: ${line}`));
  assert.ok(digestText(digest(d, now)).includes(`milestone First release [${m.id}]: ${line}`));
  assert.equal(fromBoard(board, 'en').milestone.checks, `Check time: ${line}`);   // both panels read the board this way (register.tsx follows view.js)
  assert.equal(fromBoard(board, 'es').milestone.checks, 'Tiempo de las comprobaciones: pruebas 22 min (reutilizado de una comprobación anterior en 1 de 2 comprobaciones), revisor 13 min, escaneo 2 min, total 37 min, Windows, 2 comprobaciones; pruebas 2 min, escaneo 0.1 min, total 2.1 min, macOS; 1 comprobación sin medir');
  assert.ok(boardText(board).includes(`      check time: tests 22 min, reviewer 6 min, scan 1 min, total 29 min, Windows`), 'a change shows its own');
  // each open change, in both panels and on the page, with the same line the board text puts under it
  const text = boardText(board).split('\n'), lineOf = title => text[text.findIndex(l => l.includes(`  ${title}`)) + 1].replace(/^\s*check time: /, '');
  const sortLine = 'reviewer 7 min, scan 1 min, tests 0 min (reused), total 8 min, Windows; tests 2 min, scan 0.1 min, total 2.1 min, macOS; 1 check not measured';
  assert.equal(lineOf('Sort books'), sortLine);
  assert.deepEqual(fromBoard(board, 'en').milestone.changeChecks, [`Save books: ${lineOf('Save books')}`, `Sort books: ${sortLine}`]);
  assert.match(fromBoard(board, 'es').milestone.changeChecks[0], /^Save books: pruebas 22 min, revisor 6 min, escaneo 1 min, total 29 min, Windows$/);
  const page = boardHtml(board); for (const l of [line, lineOf('Save books'), sortLine]) assert.ok(page.includes(`check time: ${l}`), l);
});

test('the panels word the check times as core does: their copy of the words is the same', () => {
  const t = checkTimes([ev({ validate: { seconds: 0, reused: true }, rerun: { seconds: 90 }, scan: { seconds: 60 }, reviewer: { seconds: 360 }, total: { seconds: 600 } }), ev({ validate: { seconds: 30 }, total: { seconds: 31 } }), { when: 'x' }]);
  for (const l of ['en', 'es']) {
    assert.equal(checksText(t, l), checkTimesText(t, l));
    assert.deepEqual(Object.keys(PANEL_WORDS[l]), Object.keys(TIME_WORDS[l])); assert.equal(PANEL_WORDS[l].head, TIME_WORDS[l].head);
  }
  assert.equal(checksLine({}, 'en'), '');
});
