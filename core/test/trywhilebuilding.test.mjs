import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tryCopy, tryCopyText, openCopy, openCopyText, freePort, portBusy } from '../src/proc.mjs';
import { startSlice, startMilestone } from '../src/slicestore.mjs';
import { loadBoard, boardText, boardHtml, untriedText, UNTRIED_WORDS } from '../src/board.mjs';
import { digest, digestText } from '../src/digest.mjs';
import { untriedText as panelText, UNTRIED_WORDS as PANEL_WORDS } from '../../panel/claude/hooks/words.js';
import { fromBoard } from '../../panel/antigravity/src/view.js';
import { setup, run } from './_checkpointslice.helper.mjs';

// The owner tries each change while Buddy builds the next (try-while-buddy-builds).
const CORE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const G = (d, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: d, encoding: 'utf8', stdio: 'pipe' });
const goal = { criteria: ['Works'], excludes: ['Nothing beyond the criteria above'] };
const NOW = '2026-12-09T10:00:00Z';

const logOf = f => fs.readFileSync(f, 'utf8').replace(/^TRY COPY: .*\n/m, '');   // the address line the copy writes first is tested apart
const PORTS = (...free) => ({ free: () => free.shift() ?? 4999, busy: n => n === 3000 });

function app(pkg) {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'try-')); const d = path.join(top, 'shop'); fs.mkdirSync(d); G(d, 'init', '-q', '-b', 'main');
  if (pkg) fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify(pkg)); fs.writeFileSync(path.join(d, 'README.md'), 'one\n');
  G(d, 'add', '-A'); G(d, 'commit', '-qm', 'first'); return { top, d };
}

test('AC1: a delivered change gets a separate copy of the project beside it, at the delivered commit, started with the project\'s own start command', () => {
  const { top, d } = app({ name: 'shop', scripts: { start: 'node server.js' }, dependencies: { x: '1' } }); const launched = [];
  const launch = (cmd, cwd, log) => { launched.push({ cmd, cwd, log }); return 4242; };
  const t = tryCopy(d, { launch });
  assert.equal(path.normalize(t.dir), path.join(fs.realpathSync.native(top), 'shop-try')); assert.ok(path.relative(fs.realpathSync.native(d), t.dir).startsWith('..'), 'outside the working copy');
  assert.equal(G(t.dir, 'rev-parse', 'HEAD').trim(), G(d, 'rev-parse', 'HEAD').trim());
  assert.deepEqual(launched[0], { cmd: 'npm install --no-audit --no-fund && npm start', cwd: t.dir, log: path.join(t.dir, '.buddy', 'try.log') });
  assert.equal(fs.readFileSync(path.join(t.dir, '.buddy', 'try.pid'), 'utf8'), '4242');
  assert.match(tryCopyText(t), /^TRY COPY: .*shop-try at [0-9a-f]{7}, starting with npm start, with no sample data \(no seed script\): tell the owner what to enter for each criterion that needs data; where to open it, once it answers, or why it did not start, is in .*try\.log$/);
  // the next delivered change moves the same copy to its commit; the owner's copy and Buddy's stay apart
  fs.writeFileSync(path.join(d, 'README.md'), 'two\n'); G(d, 'commit', '-qam', 'second'); const t2 = tryCopy(d, { launch: () => 4243 });
  assert.equal(t2.dir, t.dir); assert.equal(G(t.dir, 'rev-parse', 'HEAD').trim(), G(d, 'rev-parse', 'HEAD').trim()); assert.equal(fs.readFileSync(path.join(t.dir, 'README.md'), 'utf8').replace(/\r\n/g, '\n'), 'two\n');
  assert.equal(G(d, 'status', '--porcelain'), '', 'the working copy is untouched');
  G(d, 'worktree', 'remove', '--force', t.dir);
});

test('AC1, sample data: the project\'s own seed runs before the start, in the same log; the default library\'s seed runs after its migrations', () => {
  for (const [scripts, cmd, seed] of [[{ start: 'node server.js', seed: 'node seed.js' }, 'npm run seed && npm start', 'seed'],
    [{ start: 'vite', 'db:migrate:local': 'm', 'db:seed:local': 's' }, 'npm run db:migrate:local && npm run db:seed:local && npm start', 'db:seed:local']]) {
    const { d } = app({ name: 'shop', scripts }); const seen = []; const t = tryCopy(d, { launch: (c, cwd, log) => { seen.push([c, log]); return 1; } });
    assert.deepEqual(seen, [[cmd, path.join(t.dir, '.buddy', 'try.log')]]); assert.equal(t.seed, seed);
    assert.match(tryCopyText(t), new RegExp(`starting with npm start, sample data from npm run ${seed}; where to open it`)); G(d, 'worktree', 'remove', '--force', t.dir);
  }
});

test('AC1, sample data: with no seed script the copy says it has none and that Buddy tells the owner what to enter', () => {
  const { d } = app({ name: 'shop', scripts: { start: 'node server.js' } }); const t = tryCopy(d, { launch: c => (assert.equal(c, 'npm start'), 1) });
  assert.equal(t.seed, null); assert.match(tryCopyText(t), /with no sample data \(no seed script\): tell the owner what to enter for each criterion that needs data/);
  G(d, 'worktree', 'remove', '--force', t.dir);
});

test('AC1, sample data: with no seed script but a setup of its own, the copy does not claim to have no sample data (the setup may load some)', () => {
  const { d } = app({ name: 'shop', scripts: { setup: 'node setup.mjs', start: 'node dev.mjs start' } }); const t = tryCopy(d, { launch: () => 1 }); const text = tryCopyText(t);
  assert.equal(t.seed, null); assert.equal(t.setup, true);
  assert.match(text, /no seed script of its own, its setup may load sample data: look at the copy before telling the owner what to enter/); assert.doesNotMatch(text, /with no sample data/);
  G(d, 'worktree', 'remove', '--force', t.dir);
});

test('AC1: the run started last time is stopped only when the saved process is still the test copy\'s; otherwise nothing is stopped and the log says why', () => {
  const { d } = app({ name: 'shop', scripts: { start: 'node server.js' } }); const t = tryCopy(d, { launch: () => 1 }); const pidFile = path.join(t.dir, '.buddy', 'try.pid');
  fs.writeFileSync(pidFile, String(process.pid));   // a number that now belongs to another process: this test's own
  tryCopy(d, { launch: () => 1 }); assert.ok(process.kill(process.pid, 0), 'still running');
  assert.equal(logOf(t.log), `the process ${process.pid} saved last time is no longer the test copy, so it was not stopped\n`);
  fs.writeFileSync(pidFile, String(process.pid)); tryCopy(d, { launch: () => 1, commandOf: () => null });
  assert.match(fs.readFileSync(t.log, 'utf8'), /could not be checked, so it was not stopped/);
  if (process.platform !== 'win32') {   // the copy's own run, started in its folder, is stopped
    const own = spawn('sh', ['-c', `cd "${t.dir}" && sleep 30; exit $?`], { detached: true, stdio: 'ignore' }); fs.writeFileSync(pidFile, String(own.pid));
    const stat = () => spawnSync('ps', ['-o', 'stat=', '-p', String(own.pid)], { encoding: 'utf8' }).stdout.trim(); assert.match(stat(), /^[^Z]/, 'running before');
    tryCopy(d, { launch: () => 1 }); assert.equal(logOf(t.log), ''); spawnSync('sleep', ['0.3']); assert.match(stat(), /^(Z.*)?$/, 'stopped');
  }
  G(d, 'worktree', 'remove', '--force', t.dir);
});

test('AC1 (A1): a project with no start command gets no copy and is told it is tried as before', () => {
  const { top, d } = app({ name: 'lib', scripts: { test: 'node --test' } }); const t = tryCopy(d, { launch: () => assert.fail('nothing is started') });
  assert.equal(t.why, 'no start command'); assert.ok(!fs.existsSync(path.join(top, 'shop-try')));
  assert.equal(tryCopyText(t), 'TRY COPY: none: this project has no start command (npm start, or npm run dev:pages); the owner tries it as before');
});

test('AC1: the checkpoint that delivers a change prepares the test copy and says where it is', () => {
  const { d, id } = setup(); const seen = [];
  const r = run(d, id, { trial: repo => { seen.push(repo); return { why: 'no start command' }; } });
  assert.equal(r.slice.status, 'delivered'); assert.deepEqual(seen, [d]); assert.match(r.text, /TRY COPY: none: this project has no start command/);
});

function project(contextLine) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'untried-')); fs.mkdirSync(path.join(d, 'docs')); G(d, 'init', '-q', '-b', 'main');
  if (contextLine) fs.writeFileSync(path.join(d, 'docs', 'context.md'), `# Business context\n\n## Constraints\n- ${contextLine} \`human 2026-12-09\`\n`);
  const m = startMilestone({ repo: d, title: 'First release', name: 'mvp', request: 'r', ...goal });
  const set = (rec, status) => fs.writeFileSync(rec.file, fs.readFileSync(rec.file, 'utf8').replace(/^status: .*$/m, `status: ${status}`));
  const c = (title, status, extra = {}) => { const s = startSlice({ repo: d, title, request: 'r', ...goal, milestone: m.id, ...extra }); set(s, status); return s; };
  c('Save books', 'delivered'); c('Sort books', 'delivered'); const big = c('Lend books', 'building'); c('Find books', 'accepted'); c('Rate books', 'rework');
  set(startSlice({ repo: d, title: 'Lend form', request: 'r', ...goal, inChange: big.id }), 'delivered');   // a piece alone is no change to try
  set(startSlice({ repo: d, title: 'Loose one', request: 'r', ...goal }), 'delivered');
  G(d, 'add', '-A'); G(d, 'commit', '-qm', 'records'); return d;
}

test('AC4, the example that meets it: the board shows the delivered changes waiting to be tried against the limit, 3 of 5, on every surface', () => {
  const d = project(); const b = loadBoard(d, NOW);
  assert.deepEqual(b.untried, { count: 3, limit: 5 }, 'accepted, sent back and a piece alone are not counted');
  const line = 'Delivered changes waiting to be tried: 3 of 5';
  assert.equal(untriedText(b.untried), line); assert.ok(boardText(b).includes(`\n${line}\n`));
  const page = boardHtml(b); assert.ok(page.includes(line)); assert.ok(page.includes('Cambios entregados que esperan ser probados: 3 de 5'));
  assert.ok(digestText(digest(d, NOW)).includes(line));
  assert.equal(panelText(fromBoard(b, 'en').untried, 'en'), line); assert.equal(panelText(fromBoard(b, 'es').untried, 'es'), 'Cambios entregados que esperan ser probados: 3 de 5');
});

test('AC4, the example that does not meet it: with nothing waiting to be tried no count is shown; at the limit the owner\'s own setting says so', () => {
  const none = fs.mkdtempSync(path.join(os.tmpdir(), 'untried-')); fs.mkdirSync(path.join(none, 'docs')); G(none, 'init', '-q', '-b', 'main');
  const b0 = loadBoard(none, NOW); assert.deepEqual(b0.untried, { count: 0, limit: 5 }); assert.doesNotMatch(boardText(b0), /waiting to be tried/); assert.equal(fromBoard(b0, 'en').untried, null);
  const b = loadBoard(project('At most 3 delivered changes wait to be tried.'), NOW);
  assert.deepEqual(b.untried, { count: 3, limit: 3 }); assert.ok(boardText(b).includes('Delivered changes waiting to be tried: 3 of 3 · at the limit'));
});

test('the panels word the count as core does: their copy of the words is the same', () => {
  for (const l of ['en', 'es']) for (const u of [{ count: 2, limit: 5 }, { count: 6, limit: 5 }]) { assert.equal(panelText(u, l), untriedText(u, l)); assert.deepEqual(PANEL_WORDS[l], UNTRIED_WORDS[l]); }
});

test('AC1-AC3 and X1: Buddy\'s instructions load the skill that guides the owner to try while he builds, stops at the limit only his own changes, and guides in small groups', () => {
  const buddy = fs.readFileSync(path.join(CORE, 'agents', 'buddy.md'), 'utf8'); assert.match(buddy, /`try-while-building` skill/);
  const s = fs.readFileSync(path.join(CORE, 'skills', 'try-while-building', 'SKILL.md'), 'utf8');
  assert.match(s, /^---\nname: try-while-building\ndescription: /);
  for (const t of [/criterion by criterion/, /test copy/, /go on with everything/, /never what the owner asks for/, /small groups/, /accepts it or sends it back/, /no sample data/]) assert.match(s, t);
});

test('AC3: the copy asks for free ports (PORT and the start script\'s own *_PORT), its log says it is starting, and development\'s ports are not taken', () => {
  const { d } = app({ name: 'shop', scripts: { start: 'node server.js --api $API_PORT' } }); const seen = [];
  const t = tryCopy(d, { launch: (c, cwd, log, env, ports) => { seen.push(env, ports); return 1; }, ports: PORTS(41001, 41002) });
  assert.deepEqual(seen, [{ PORT: '41001', API_PORT: '41002' }, ['41001']]);
  assert.match(fs.readFileSync(t.log, 'utf8'), /^TRY COPY: starting; its address is written here once it answers; Buddy asks it for PORT=41001, API_PORT=41002\n/);
  G(d, 'worktree', 'remove', '--force', t.dir);
});
test('AC3, A2: a port the start command keeps for itself that is busy stops the copy, and the log says which', () => {
  const { d } = app({ name: 'shop', scripts: { start: 'vite --port 3000' } });
  const t = tryCopy(d, { launch: () => assert.fail('not started while the port is busy'), ports: PORTS(41003) });
  assert.equal(t.started, false); assert.deepEqual(t.busy, ['3000']); assert.match(tryCopyText(t), /not started, port 3000 is busy/);
  assert.match(fs.readFileSync(t.log, 'utf8'), /its start command keeps port 3000[\s\S]*not started: port 3000 kept by the start command is busy/);
  let asked; const free = tryCopy(d, { launch: (...a) => { asked = a[4]; return 9; }, ports: { free: () => 41004, busy: () => false } }); assert.equal(free.started, true); assert.deepEqual(asked, ['3000']);
  G(d, 'worktree', 'remove', '--force', t.dir);
});
test('AC3: the real probes give a port nobody uses and see a busy one, on one loopback address or on both', async () => {
  const { createServer } = await import('node:net'); const n = freePort(); assert.ok(n > 0 && !portBusy(n));
  for (const host of ['127.0.0.1', undefined]) {   // 127.0.0.1 only, then dual-stack (answers on 127.0.0.1 and ::1 both)
    const srv = createServer().listen(n, host); await new Promise(r => srv.on('listening', r));
    assert.equal(portBusy(n), true, `busy with a server on ${host ?? 'both addresses'}`); await new Promise(r => srv.close(r));
  }
});

// say-where-test-copy-is: the real start, with an application that keeps its own port whatever Buddy asks.
const until = async (log, re) => { for (let i = 0; i < 240; i++) { const s = fs.readFileSync(log, 'utf8'); if (re.test(s)) return s; await new Promise(r => setTimeout(r, 250)); } assert.fail(`${re} is not in:\n${fs.readFileSync(log, 'utf8')}`); };
const stopCopy = t => { const pid = Number(fs.readFileSync(path.join(t.dir, '.buddy', 'try.pid'), 'utf8')); if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(pid), '/T', '/F']); else try { process.kill(-pid, 'SIGKILL'); } catch { /* it ended */ } };
test('the log gives the address that answers, not the port Buddy asked for, and shows what the setup and the start print', async () => {
  const n = freePort(); const { d } = app({ name: 'shop', scripts: { setup: 'node setup.mjs', start: 'node server.mjs' } });
  fs.writeFileSync(path.join(d, 'setup.mjs'), "console.log('the setup speaks');");
  fs.writeFileSync(path.join(d, 'server.mjs'), `import http from 'node:http'; console.log('open http://localhost:\\x1b[1m${n}\\x1b[22m/'); setTimeout(() => http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end('<p>shop'); }).listen(${n}), 2500);`);
  G(d, 'add', '-A'); G(d, 'commit', '-qm', 'app'); const t = tryCopy(d);
  try {
    assert.match(fs.readFileSync(t.log, 'utf8'), /^TRY COPY: starting; its address is written here once it answers/);
    assert.doesNotMatch(await until(t.log, /the setup speaks/), /TRY COPY: open/, 'no address before it answers');
    const s = await until(t.log, /TRY COPY: open/); assert.match(s, new RegExp(`TRY COPY: open http://localhost:${n}\\n`));
  } finally { stopCopy(t); }
});
test('a copy that does not start says so, with why', async () => {
  const { d } = app({ name: 'shop', scripts: { start: 'node server.mjs' } }); fs.writeFileSync(path.join(d, 'server.mjs'), "console.error('the database is not there'); process.exit(3);");
  G(d, 'add', '-A'); G(d, 'commit', '-qm', 'app'); const t = tryCopy(d);
  const s = await until(t.log, /it did not start[\s\S]*the database is not there/); assert.match(s, /TRY COPY: it did not start \(exit \d+\); the last it printed:/); assert.doesNotMatch(s, /TRY COPY: open/);
});

test('what already answered before the start, such as development\'s own application, is never taken for the copy', async () => {
  const { createServer } = await import('node:http'); const page = (q, r) => { r.setHeader('content-type', 'text/html'); r.end('<p>development'); };
  const dev = createServer(page).listen(0); await new Promise(r => dev.on('listening', r)); const busy = dev.address().port, own = freePort();
  const { d } = app({ name: 'shop', scripts: { start: 'node server.mjs' } });
  fs.writeFileSync(path.join(d, 'server.mjs'), `import http from 'node:http'; console.log('open http://localhost:${busy}'); setTimeout(() => http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end('<p>shop'); }).listen(${own}, () => console.log('http://localhost:${own}')), 4000);`);
  G(d, 'add', '-A'); G(d, 'commit', '-qm', 'app'); const t = tryCopy(d);
  try { const s = await until(t.log, /TRY COPY: open/); assert.match(s, new RegExp(`port ${busy} was already in use by another program`)); assert.match(s, new RegExp(`TRY COPY: open http://localhost:${own}\\n`)); } finally { stopCopy(t); dev.close(); }
});

// The copy stops with the computer or with the tool that started it (seen in a real project): its log then named an address nobody answered at.
test('a copy that is off is opened again at its commit with only its start command, so what the owner made in it stays; one that answers, or that Buddy did not start, is left alone', () => {
  const { d } = app({ name: 'shop', scripts: { setup: 'node s.mjs', seed: 'node seed.mjs', start: 'node server.js' } }); const none = () => assert.fail('nothing is started');
  assert.equal(openCopy(d, { launch: none }).state, 'none', 'no change was delivered yet');
  const t = tryCopy(d, { launch: () => 4242 }); const at = G(t.dir, 'rev-parse', 'HEAD'); fs.writeFileSync(path.join(t.dir, 'orders.db'), 'an order'); fs.writeFileSync(path.join(d, 'README.md'), 'two\n'); G(d, 'commit', '-qam', 'second');
  const ours = () => `node trywatch.mjs ${t.dir}`; const says = (busy, commandOf, launch = none) => openCopy(d, { launch, commandOf, ports: { free: () => 41005, busy: () => busy } });
  assert.equal(says(false, ours).state, 'starting'); fs.appendFileSync(t.log, 'TRY COPY: open http://localhost:41001; it asks for PORT=41001\n');   // as 0.9.8 wrote it
  const open = says(true, ours); assert.equal(openCopyText(open), 'TRY COPY: open http://localhost:41001, it answers');
  assert.equal(says(false, ours).state, 'silent'); assert.match(openCopyText(says(true, () => '')), /answers, but not from what Buddy started/);
  const ran = []; const again = says(false, () => 'another program', (cmd, cwd) => { ran.push([cmd, cwd]); return 4343; });
  assert.deepEqual(ran, [['npm start', t.dir]], 'neither the setup nor the sample data'); assert.match(openCopyText(again), /it was off; opened again with npm start, at the same version and with the data it had/);
  assert.equal(G(t.dir, 'rev-parse', 'HEAD'), at); assert.ok(fs.existsSync(path.join(t.dir, 'orders.db'))); assert.equal(fs.readFileSync(path.join(t.dir, '.buddy', 'try.pid'), 'utf8'), '4343');
  assert.doesNotMatch(fs.readFileSync(t.log, 'utf8'), /41001/, 'the old address is gone'); G(d, 'worktree', 'remove', '--force', t.dir);
});
