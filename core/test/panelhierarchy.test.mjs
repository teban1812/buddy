import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const CLAUDE_REG = path.join(ROOT, 'panel', 'claude', 'hooks', 'register.tsx');
const AG_PAGE = path.join(ROOT, 'panel', 'antigravity', 'src', 'page.js');
const AG_HTML = path.join(ROOT, 'panel', 'antigravity', 'src', 'page.html');
const AG_BUNDLE = path.join(ROOT, 'panel', 'antigravity', 'dist', 'server.mjs');

// The order is the one of order-panel-by-what-waits (AC1): what waits, the milestone, now and next, rework and times.
test('AC1: Claude Code panel renders sections in order Project -> Waiting for you -> Milestone -> Now -> Next -> rework and times', () => {
  const reg = fs.readFileSync(CLAUDE_REG, 'utf8');
  const renderBlock = reg.slice(reg.indexOf("on('ui.render'"));
  const at = ['{s.projectName &&', 'w.headline(', '{s.milestone &&', '{w.now}', '{w.next}', 'key="numbers"'].map(x => renderBlock.indexOf(x));
  assert.ok(at.every(i => i >= 0), String(at));
  assert.deepEqual(at, [...at].sort((a, b) => a - b));
});

test('AC1: Antigravity panel (source and built bundle) renders sections in the same order', () => {
  const page = fs.readFileSync(AG_PAGE, 'utf8');
  const block = page.slice(page.indexOf('root.replaceChildren(...'));
  const at = ['header()', 'waiting,', 'snap.milestone ?', '...now', 'numbers,'].map(x => block.indexOf(x));
  assert.ok(at.every(i => i >= 0), String(at));
  assert.deepEqual(at, [...at].sort((a, b) => a - b));
  // The built bundle keeps that order (what the page draws is tested in panelorder.test.mjs).
  const bundle = fs.readFileSync(AG_BUNDLE, 'utf8');
  // Minified, a section is a variable: what its definition (the last one before the call) draws says which it is.
  const call = /replaceChildren\(\.\.\.\[([\w$]+)\(\),([\w$]+),[\w$]+\.milestone\?[^;]*?:"",\.\.\.([\w$]+),([\w$]+),/.exec(bundle);
  assert.ok(call, 'built bundle draws the project, a section, the milestone and two more, in that order');
  const drawn = v => { const i = Math.max(bundle.lastIndexOf(`,${v}=`, call.index), bundle.lastIndexOf(` ${v}=`, call.index)); return bundle.slice(i, i + 400); };
  assert.match(drawn(call[2]), /headline/, 'what waits goes between the project and the milestone');
  assert.match(drawn(call[3]), /\.now\b/, 'now and next go after the milestone');
  assert.match(drawn(call[4]), /"data-key":"numbers"/, 'the rework and the times go last');
});

test('AC2: Claude Code panel uses the single uniform █ glyph for step progress instead of ●/○', () => {
  const reg = fs.readFileSync(CLAUDE_REG, 'utf8');
  const codeOnly = reg.replace(/\/\/.*$/gm, '');
  assert.ok(!codeOnly.includes('●') && !codeOnly.includes('○'), 'register.tsx code does not use ● or ○');
  assert.match(reg, /const CELL = '█'/);
  assert.match(reg, /key="s-done"[^>]*>\{CELL\.repeat\(full\)\}<\/Text>/);
  assert.match(reg, /key="s-rest"[^>]*dimColor>\{CELL\.repeat\(rest\)\}<\/Text>/);
});

test('AC3: Antigravity panel uses CSS .sbar matching .mbar instead of ●/○, in source and built bundle', () => {
  const page = fs.readFileSync(AG_PAGE, 'utf8');
  const html = fs.readFileSync(AG_HTML, 'utf8');
  const bundle = fs.readFileSync(AG_BUNDLE, 'utf8');

  assert.ok(!page.includes('●') && !page.includes('○'), 'page.js contains no ● or ○ glyphs');
  assert.ok(!html.includes('●') && !html.includes('○'), 'page.html contains no ● or ○ glyphs');
  assert.ok(!bundle.includes('●') && !bundle.includes('○'), 'built dist/server.mjs contains no ● or ○ glyphs');
  assert.match(page, /className:\s*'sbar',\s*'aria-hidden':\s*'true'/);
  assert.match(page, /className:\s*'s-done'/);
  assert.ok(html.includes('.sbar{'), 'page.html styles .sbar');
  assert.ok(bundle.includes('.sbar{') && bundle.includes('sbar'), 'built bundle carries .sbar CSS and markup');
});
