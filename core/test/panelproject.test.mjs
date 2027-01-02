import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadBoard } from '../src/board.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PLUGIN = path.join(ROOT, 'panel', 'antigravity');
const CLAUDE = path.join(ROOT, 'panel', 'claude');
const tmp = p => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), p)));

function makeProject(name, title) {
  const base = tmp('panelproj-');
  const dir = path.join(base, name);
  fs.mkdirSync(path.join(dir, 'docs', 'buddy'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'core', 'bin'), { recursive: true });
  const board = {
    now: '2026-11-27T00:00:00Z',
    project: name,
    current: [],
    slices: [],
    next: null,
    milestones: [{ id: 'm', title, status: 'building', changes: { accepted: 1, total: 2 }, groups: { done: 1, owner: 0, agent: 1, define: 0 } }],
    view: [],
  };
  const prog = `import fs from 'node:fs'; const a = process.argv.slice(2);
if (a[1] === '--out') fs.writeFileSync(a[2], ${JSON.stringify(`<html>${name}</html>`)}); else console.log(${JSON.stringify(JSON.stringify(board))});`;
  fs.writeFileSync(path.join(dir, 'core', 'bin', 'buddy.mjs'), prog);
  return dir;
}

async function session(cwd, env, fn) {
  const home = tmp('panelproj-home-');
  const p = spawn(process.execPath, [path.join(PLUGIN, 'dist', 'server.mjs')], { cwd, env: { ...process.env, BUDDY_HOME: home, PATH: path.join(home, 'nobin'), ...env } });
  let buf = ''; const waiting = new Map(); let id = 0;
  p.stdout.on('data', c => { buf += c; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); waiting.get(m.id)?.(m); } });
  const call = (method, params = {}) => new Promise((res, rej) => { const n = ++id; const t = setTimeout(() => rej(new Error(`no answer to ${method}`)), 20_000); waiting.set(n, m => { clearTimeout(t); res(m); }); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: n, method, params }) + '\n'); });
  try {
    await call('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '0' } });
    p.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
    return await fn(call);
  } finally { p.kill(); }
}

test('AC1: Buddy instructions tell him to call buddy_board once on the first turn with the open project folder when available', () => {
  const buddy = fs.readFileSync(path.join(ROOT, 'core', 'agents', 'buddy.md'), 'utf8');
  assert.match(buddy, /buddy_board.*first turn.*project/i);
  assert.match(buddy, /Antigravity/i);
});

test('AC2: Antigravity server returns project and projectName, pins multi-project calls, and opens the pinned project full board', { skip: process.platform === 'win32' }, async () => {
  const projA = makeProject('alpha-app', 'Alpha v1');
  const projB = makeProject('beta-app', 'Beta v2');
  const subA = path.join(projA, 'docs', 'buddy');
  await session(tmp('panelproj-server-'), {}, async call => {
    const tools = (await call('tools/list')).result.tools;
    const openTool = tools.find(t => t.name === 'buddy_open_board');
    assert.ok(openTool.inputSchema?.properties?.project, 'buddy_open_board accepts optional project');

    // Project A called from a subfolder returns canonical root and project name
    const a1 = (await call('tools/call', { name: 'buddy_board', arguments: { project: subA } })).result.structuredContent;
    assert.equal(a1.project, projA);
    assert.equal(a1.projectName, 'alpha-app');
    assert.equal(a1.milestone.title, 'Alpha v1');

    // Project B opens on the same MCP server, overwriting the server's remembered project
    const b1 = (await call('tools/call', { name: 'buddy_board', arguments: { project: projB } })).result.structuredContent;
    assert.equal(b1.project, projB);
    assert.equal(b1.projectName, 'beta-app');
    assert.equal(b1.milestone.title, 'Beta v2');

    // Project A's pinned refresh still returns Project A, not Project B
    const a2 = (await call('tools/call', { name: 'buddy_board', arguments: { project: a1.project } })).result.structuredContent;
    assert.equal(a2.project, projA);
    assert.equal(a2.projectName, 'alpha-app');
    assert.equal(a2.milestone.title, 'Alpha v1');

    // Project B's pinned openBoard opens Project B's board even after Project A refreshed
    await call('tools/call', { name: 'buddy_open_board', arguments: { project: b1.project } });
    assert.equal(fs.readFileSync(path.join(projB, '.buddy', 'board.html'), 'utf8'), '<html>beta-app</html>');
    assert.ok(!fs.existsSync(path.join(projA, '.buddy', 'board.html')), 'opening B did not write to A');

    // Invalid project passed to buddy_open_board is refused
    const bad = (await call('tools/call', { name: 'buddy_open_board', arguments: { project: tmp('panelproj-notbuddy-') } })).result;
    assert.equal(bad.isError, true);
    assert.equal(bad.structuredContent.code, 3);
  });
});

test('AC2: Antigravity page renders projectName at the top and pins refreshes and buddy_open_board to snap.project', async () => {
  const pageSrc = fs.readFileSync(path.join(PLUGIN, 'src', 'page.js'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(PLUGIN, 'src', 'page.html'), 'utf8');
  const bundle = fs.readFileSync(path.join(PLUGIN, 'dist', 'server.mjs'), 'utf8');
  assert.match(pageSrc, /pinnedProject/);
  assert.match(pageSrc, /snap\.projectName/);
  assert.match(pageSrc, /buddy_open_board.*arguments:\s*args/s);
  assert.ok(htmlSrc.includes('.proj{'), 'page.html styles the project header');
  assert.ok(bundle.includes('projectName') && bundle.includes('.proj{'), 'built dist/server.mjs includes projectName header');

  const { fromBoard } = await import(pathToFileURL(path.join(PLUGIN, 'src', 'view.js')).href);
  assert.equal(fromBoard({ now: '2026-11-27T00:00:00Z', project: 'my-proj' }, 'en').projectName, 'my-proj');
  assert.equal(fromBoard({ now: '2026-11-27T00:00:00Z' }, 'en').projectName, '');
});

test('AC3: loadBoard emits project basename and Claude Code panel renders projectName at the top', () => {
  const dir = path.join(tmp('panelproj-board-'), 'demo-project');
  fs.mkdirSync(path.join(dir, 'docs', 'buddy'), { recursive: true });
  const b = loadBoard(dir, '2026-11-27T00:00:00Z');
  assert.equal(b.project, 'demo-project');

  const reg = fs.readFileSync(path.join(CLAUDE, 'hooks', 'register.tsx'), 'utf8');
  const types = fs.readFileSync(path.join(CLAUDE, 'types', 'index.d.ts'), 'utf8');
  assert.match(types, /projectName\?:\s*string/);
  assert.match(reg, /projectName:\s*b\.project\s*\|\|\s*fallback/);
  assert.match(reg, /\{s\.projectName\s*&&\s*<Text[^>]*>\{s\.projectName\}<\/Text>\}/);
  // Rendered above the Waiting for you section
  assert.ok(reg.indexOf('{s.projectName &&') < reg.indexOf('w.headline('), 'projectName renders above Waiting for you');
});
