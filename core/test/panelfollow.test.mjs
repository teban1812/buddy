import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PLUGIN = path.join(ROOT, 'panel', 'antigravity');
const tmp = p => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), p)));

function makeProject(name, title) {
  const base = tmp('panelfollow-');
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

function runHook(input, dataDir) {
  const env = { ...process.env };
  if (dataDir !== undefined) env.PLUGIN_DATA = dataDir; else delete env.PLUGIN_DATA;
  return spawnSync(process.execPath, ['./src/hook.mjs'], {
    cwd: PLUGIN,
    env,
    input,
    encoding: 'utf8',
    timeout: 5_000,
  });
}

async function session(cwd, env, fn) {
  const home = tmp('panelfollow-home-');
  const p = spawn(process.execPath, [path.join(PLUGIN, 'dist', 'server.mjs')], {
    cwd,
    env: { ...process.env, BUDDY_HOME: home, PATH: path.join(home, 'nobin'), ...env },
  });
  let buf = ''; const waiting = new Map(); let id = 0;
  p.stdout.on('data', c => {
    buf += c;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const m = JSON.parse(buf.slice(0, i));
      buf = buf.slice(i + 1);
      waiting.get(m.id)?.(m);
    }
  });
  const call = (method, params = {}) => new Promise((res, rej) => {
    const n = ++id;
    const t = setTimeout(() => rej(new Error(`no answer to ${method}`)), 20_000);
    waiting.set(n, m => { clearTimeout(t); res(m); });
    p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: n, method, params }) + '\n');
  });
  try {
    await call('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '0' } });
    p.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
    return await fn(call);
  } finally { p.kill(); }
}

test('AC1: hooks.json declares SessionStart and PreInvocation handlers using the Antigravity native hook format', () => {
  const hooksPath = path.join(PLUGIN, 'hooks.json');
  assert.ok(fs.existsSync(hooksPath), 'panel/antigravity/hooks.json exists');
  const hooks = JSON.parse(fs.readFileSync(hooksPath, 'utf8'));
  const entry = hooks['buddy-panel-active-project'];
  assert.ok(entry, 'named hook group exists');
  for (const event of ['SessionStart', 'PreInvocation']) {
    assert.ok(Array.isArray(entry[event]) && entry[event].length > 0, `${event} is a non-empty flat array`);
    assert.equal(entry[event][0].type, 'command');
    assert.equal(entry[event][0].command, 'node ./src/hook.mjs');
    assert.equal(entry[event][0].matcher, undefined, 'no matcher wrapper on flat handler array');
  }
  assert.ok(fs.existsSync(path.join(PLUGIN, 'src', 'hook.mjs')), 'src/hook.mjs exists');
});

test('AC1: hook.mjs resolves Buddy roots from workspacePaths/cwd, updates PLUGIN_DATA/project.json, and never fails on bad input', () => {
  const dataDir = path.join(tmp('panelfollow-data-'), 'nested');
  const projA = makeProject('alpha', 'Alpha v1');
  const projB = makeProject('beta', 'Beta v2');
  const subA = path.join(projA, 'docs', 'buddy');
  const nonBuddy = tmp('panelfollow-notbuddy-');

  // Subfolder inside Project A resolves to Project A root
  const r1 = runHook(JSON.stringify({ workspacePaths: [nonBuddy, subA], cwd: nonBuddy }), dataDir);
  assert.equal(r1.status, 0);
  assert.equal(r1.stdout.trim(), '{}');
  const s1 = JSON.parse(fs.readFileSync(path.join(dataDir, 'project.json'), 'utf8'));
  assert.equal(s1.project, projA);
  assert.deepEqual(s1.projects, [projA]);
  assert.equal(typeof s1.updatedAt, 'number');

  // Second project prepends and deduplicates
  const r2 = runHook(JSON.stringify({ cwd: projB }), dataDir);
  assert.equal(r2.status, 0);
  assert.equal(r2.stdout.trim(), '{}');
  const s2 = JSON.parse(fs.readFileSync(path.join(dataDir, 'project.json'), 'utf8'));
  assert.equal(s2.project, projB);
  assert.deepEqual(s2.projects, [projB, projA]);
  assert.ok(s2.updatedAt >= s1.updatedAt);

  // Non-Buddy folder, empty stdin, and malformed JSON exit 0, output {}, and preserve project.json
  for (const input of [JSON.stringify({ workspacePaths: [nonBuddy], cwd: nonBuddy }), '', '{not json']) {
    const r = runHook(input, dataDir);
    assert.equal(r.status, 0);
    assert.equal(r.stdout.trim(), '{}');
  }
  const s3 = JSON.parse(fs.readFileSync(path.join(dataDir, 'project.json'), 'utf8'));
  assert.equal(s3.project, projB);
  assert.deepEqual(s3.projects, [projB, projA]);

  // Deleted project is pruned from projects list on next hook run
  fs.rmSync(projA, { recursive: true, force: true });
  const r4 = runHook(JSON.stringify({ cwd: projB }), dataDir);
  assert.equal(r4.status, 0);
  const s4 = JSON.parse(fs.readFileSync(path.join(dataDir, 'project.json'), 'utf8'));
  assert.deepEqual(s4.projects, [projB]);
});

test('AC2: server.js reloads project.json fresh after hook updates, returns projects and stateUpdatedAt, and supports followAfter', async () => {
  const dataDir = tmp('panelfollow-srv-data-');
  const projA = makeProject('alpha-proj', 'Alpha v1');
  const projB = makeProject('beta-proj', 'Beta v2');
  const board = (call, args = {}) => call('tools/call', { name: 'buddy_board', arguments: args });

  // Hook activates Project A before server starts
  runHook(JSON.stringify({ cwd: projA }), dataDir);

  await session(tmp('panelfollow-plugin-'), { PLUGIN_DATA: dataDir }, async call => {
    const a1 = (await board(call)).result.structuredContent;
    assert.equal(a1.project, projA);
    assert.equal(a1.projectName, 'alpha-proj');
    assert.deepEqual(a1.projects, [{ path: projA, name: 'alpha-proj' }]);
    assert.ok(a1.stateUpdatedAt > 0);

    // Hook activates Project B while the MCP server is already running
    const tBefore = a1.stateUpdatedAt;
    fs.writeFileSync(path.join(dataDir, 'project.json'), JSON.stringify({
      project: projB,
      projects: [projB, projA],
      updatedAt: tBefore + 1000,
    }));

    // Unpinned refresh picks up Project B fresh without restarting server
    const b1 = (await board(call)).result.structuredContent;
    assert.equal(b1.project, projB);
    assert.equal(b1.projectName, 'beta-proj');
    assert.equal(b1.milestone.title, 'Beta v2');
    assert.deepEqual(b1.projects, [
      { path: projB, name: 'beta-proj' },
      { path: projA, name: 'alpha-proj' },
    ]);
    assert.equal(b1.stateUpdatedAt, tBefore + 1000);

    // User manually picks Project A via dropdown (pinned at b1.stateUpdatedAt)
    const pickedA = (await board(call, { project: projA })).result.structuredContent;
    assert.equal(pickedA.project, projA);
    assert.equal(pickedA.milestone.title, 'Alpha v1');

    // Periodic refresh with followAfter === updatedAt stays on Project A
    const stayA = (await board(call, { project: projA, followAfter: b1.stateUpdatedAt })).result.structuredContent;
    assert.equal(stayA.project, projA);
    assert.equal(stayA.milestone.title, 'Alpha v1');

    // Later, hook fires in Project B's chat with a newer timestamp -> auto-follows Project B!
    fs.writeFileSync(path.join(dataDir, 'project.json'), JSON.stringify({
      project: projB,
      projects: [projB, projA],
      updatedAt: b1.stateUpdatedAt + 2000,
    }));
    const autoB = (await board(call, { project: projA, followAfter: b1.stateUpdatedAt })).result.structuredContent;
    assert.equal(autoB.project, projB);
    assert.equal(autoB.milestone.title, 'Beta v2');
    assert.equal(autoB.stateUpdatedAt, b1.stateUpdatedAt + 2000);
  });
});

test('AC3: page.js, page.html, and dist/server.mjs render a silent project selector dropdown and auto-follow newer hook updates', () => {
  const pageSrc = fs.readFileSync(path.join(PLUGIN, 'src', 'page.js'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(PLUGIN, 'src', 'page.html'), 'utf8');
  const bundle = fs.readFileSync(path.join(PLUGIN, 'dist', 'server.mjs'), 'utf8');

  assert.match(pageSrc, /proj-select/);
  assert.match(pageSrc, /followAfter/);
  assert.match(pageSrc, /stateUpdatedAt/);
  assert.match(pageSrc, /pickProject/);
  // pickProject switches silently via callServerTool, never via sendMessage
  const pickFn = pageSrc.match(/async function pickProject[\s\S]*?\n\}/)?.[0] ?? '';
  assert.ok(pickFn.includes("callServerTool({ name: 'buddy_board'"), 'pickProject calls buddy_board');
  assert.ok(!pickFn.includes('sendMessage'), 'pickProject never sends a chat message');
  assert.ok(htmlSrc.includes('.proj-select{'), 'page.html styles the project selector');
  assert.ok(bundle.includes('proj-select') && bundle.includes('followAfter') && bundle.includes('stateUpdatedAt'), 'built bundle carries selector and auto-follow logic');
});
