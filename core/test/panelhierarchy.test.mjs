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

test('AC1: Claude Code panel renders sections in order Project -> Milestone -> Waiting for you -> Now -> Next', () => {
  const reg = fs.readFileSync(CLAUDE_REG, 'utf8');
  const renderBlock = reg.slice(reg.indexOf("on('ui.render'"));
  const iProject = renderBlock.indexOf('{s.projectName &&');
  const iMilestone = renderBlock.indexOf('{s.milestone &&');
  const iWaits = renderBlock.indexOf('{w.waits}');
  const iNow = renderBlock.indexOf('{w.now}');
  const iNext = renderBlock.indexOf('{w.next}');

  assert.ok(iProject >= 0, 'renders project name');
  assert.ok(iMilestone > iProject, 'Milestone renders immediately after Project');
  assert.ok(iWaits > iMilestone, 'Waiting for you renders after Milestone');
  assert.ok(iNow > iWaits, 'Now renders after Waiting for you');
  assert.ok(iNext > iNow, 'Next renders after Now');
});

test('AC1: Antigravity panel (source and built bundle) renders sections in order Project -> Milestone -> Waiting for you -> Now -> Next', () => {
  const page = fs.readFileSync(AG_PAGE, 'utf8');
  const replaceBlock = page.slice(page.indexOf('root.replaceChildren('));
  const iHeader = replaceBlock.indexOf('header()');
  const iMilestone = replaceBlock.indexOf('snap.milestone ?');
  const iWaits = replaceBlock.indexOf('section(w.waits');
  const iNow = replaceBlock.indexOf('section(w.now');
  const iNext = replaceBlock.indexOf('section(w.next');

  assert.ok(iHeader >= 0, 'renders project header');
  assert.ok(iMilestone > iHeader, 'Milestone renders immediately after Project');
  assert.ok(iWaits > iMilestone, 'Waiting for you renders after Milestone');
  assert.ok(iNow > iWaits, 'Now renders after Waiting for you');
  assert.ok(iNext > iNow, 'Next renders after Now');

  // Verify the built dist/server.mjs bundle preserves the same order inside replaceChildren
  const bundle = fs.readFileSync(AG_BUNDLE, 'utf8');
  const match = bundle.match(/replaceChildren\([^;]*?\.waits[\s\S]*?\.next[\s\S]*?\)/);
  assert.ok(match, 'built bundle contains replaceChildren with panel sections');
  const call = match[0];
  const bMilestone = call.indexOf('.milestone');
  const bWaits = call.indexOf('.waits');
  const bNow = call.indexOf('.now');
  const bNext = call.indexOf('.next');
  assert.ok(bMilestone >= 0 && bWaits > bMilestone && bNow > bWaits && bNext > bNow, 'built bundle preserves Milestone -> Waiting -> Now -> Next order');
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
