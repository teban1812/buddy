import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadBoard, boardText } from '../src/board.mjs';
import { digest, digestText } from '../src/digest.mjs';
import { scanDays } from '../src/context.mjs';

// The last security scan has a validity period (warn-when-the-last-security-scan-has-run).
const CORE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUDDY = path.join(CORE, 'bin', 'buddy.mjs');
const NOW = '2026-12-20T10:00:00Z';
function project(scanAt, context = '') {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'scanwarn-')); fs.mkdirSync(path.join(d, 'docs'));
  execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: d });
  if (context) fs.writeFileSync(path.join(d, 'docs', 'context.md'), `# Business context\n\n## Constraints\n- ${context} \`human 2026-12-20\`\n`);
  if (scanAt) { fs.mkdirSync(path.join(d, '.buddy'), { recursive: true }); fs.writeFileSync(path.join(d, '.buddy', `evidence-${scanAt.replace(/:/g, '')}-aaaaaaaa.json`), JSON.stringify({ when: scanAt, slice: 'x', checks: { validate: 'passed', scan: 'passed' } })); }
  return d;
}
const cli = (d, ...a) => execFileSync('node', [BUDDY, ...a, '--repo', d, '--now', NOW], { encoding: 'utf8' });

test('AC1, the example that meets it: a scan of 9 days ago is said on the board and the digest', () => {
  const d = project('2026-12-11T10:00:00Z');
  const line = 'The last security scan is 9 days old (it is valid for 7): run it again';
  assert.ok(boardText(loadBoard(d, NOW)).includes(`\n${line}\n`)); assert.ok(digestText(digest(d, NOW)).includes(`\n${line}\n`));
});
test('AC1, the example that does not: a scan from yesterday adds no line', () => {
  const d = project('2026-12-19T10:00:00Z');
  assert.ok(!/security scan/.test(boardText(loadBoard(d, NOW)))); assert.ok(!/security scan/.test(digestText(digest(d, NOW))));
});
test('AC1: the period is the number on the context line about the security scan, 7 by default', () => {
  assert.equal(scanDays(project(null)), 7);
  const d = project('2026-12-11T10:00:00Z', 'A security scan is valid for 14 days');
  assert.equal(scanDays(d), 14); assert.ok(!/security scan/.test(boardText(loadBoard(d, NOW))), 'nine days old is inside 14');
});
test('AC2: a project with no scan says so once: the second board does not repeat it', () => {
  const d = project(null);
  assert.match(cli(d, 'board'), /No security scan has run in this project yet/);
  assert.doesNotMatch(cli(d, 'board'), /security scan/); assert.doesNotMatch(cli(d, 'digest'), /security scan/);
});
