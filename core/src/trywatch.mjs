// Starts the owner's test copy and says in its log where it really is (say-where-test-copy-is): Buddy asks the application for a free port, but an application may
// keep its own, so an address is written only once it answers. It is a process of its own, detached, that lives as long as the application: on Windows a program
// started detached has no console, and what npm starts from it writes nowhere; started from here, with a hidden console, everything it prints reaches the log.
// Run as `node trywatch.mjs <the copy's folder> <log> <JSON: { cmd, ports }>`; the folder stays plain on its command line, which is how Buddy knows the process is the copy's.
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { startAgain, spawnSync } from './proc.mjs';

const [dir, log, what] = process.argv.slice(2); const { cmd, ports } = JSON.parse(what);
const EVERY = 1000, SETTLE = 20000, SLOW = 15 * 60000, AFTER_END = 60000;
const say = s => fs.appendFileSync(log, `TRY COPY: ${s}\n`);
const from = fs.statSync(log).size;   // what the application prints starts here
const printed = () => fs.readFileSync(log).subarray(from).toString('utf8').replace(/\x1b\[[0-9;]*m/g, '');

// The addresses it may be at: the ports Buddy asked for or read in the start command, then what the application prints, in that order.
const addresses = () => [...new Set([...ports.map(p => `http://localhost:${p}`), ...[...printed().matchAll(/\b(https?):\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1?\]):(\d{2,5})\b/g)].map(m => `${m[1]}://localhost:${m[2]}`)])];
// 'page' when a web page answers (or sends to one), 'other' when something else does (an API, or https, whose local certificate is not judged here), '' when nothing.
const page = url => new Promise(done => { const r = http.get(url, { timeout: 5000, headers: { accept: 'text/html' } }, a => { a.resume(); done((a.statusCode >= 300 && a.statusCode < 400) || (a.statusCode < 400 && /text\/html/.test(a.headers['content-type'] || '')) ? 'page' : 'other'); }); r.on('timeout', () => r.destroy()).on('error', () => done('')); });
const open = url => new Promise(done => { const s = net.connect(Number(new URL(url).port || 443), 'localhost'); s.setTimeout(5000, () => s.destroy()).on('connect', () => { done('other'); s.destroy(); }).on('error', () => done('')).on('close', () => done('')); });

// The ports something already listened on before the start (the project's own development, say): what answers there is not the copy, until that program leaves the port.
function listening() {
  if (process.platform === 'linux') return ['/proc/net/tcp', '/proc/net/tcp6'].flatMap(f => { try { return fs.readFileSync(f, 'utf8').split('\n').map(l => l.trim().split(/\s+/)).filter(c => c[3] === '0A').map(c => parseInt(c[1].split(':').pop(), 16)); } catch { return []; } });
  // macOS 27 answers nothing to netstat when a program such as Node asks, so lsof is asked too (it sees only this user's programs)
  const seen = process.platform !== 'darwin' ? [] : (spawnSync('lsof', ['-nP', '-iTCP', '-sTCP:LISTEN'], { encoding: 'utf8' }).stdout || '').split('\n').map(l => Number(/:(\d+) \(LISTEN\)/.exec(l)?.[1])).filter(Boolean);
  // a listening socket has no other end: its foreign address ends in port 0 on Windows (whose word for the state is translated) and in * on macOS
  return seen.concat((spawnSync('netstat', ['-an', '-p', 'tcp'], { encoding: 'utf8', windowsHide: true }).stdout + (process.platform === 'win32' ? spawnSync('netstat', ['-an', '-p', 'tcpv6'], { encoding: 'utf8', windowsHide: true }).stdout : ''))
    .split('\n').map(l => l.trim().split(/\s+/)).map(c => process.platform === 'win32' ? [c[1], c[2]] : [c[3], c[4]]).filter(c => /[:.](0|\*)$/.test(c[1] || '')).map(c => Number(/[:.](\d+)$/.exec(c[0])?.[1])));
}
const others = new Set(listening()), told = new Set();

const fd = fs.openSync(log, 'a');
const child = await startAgain(() => spawn(cmd, { cwd: dir, shell: true, windowsHide: true, stdio: ['ignore', fd, fd] }));
let ended = null; child.on('error', e => { ended ??= { why: e.message, at: Date.now() }; }); child.on('exit', (code, signal) => { ended ??= { code, why: `exit ${code ?? signal}`, at: Date.now() }; });

const since = Date.now(); let where = null, first = null, slow = false;
const last = () => { const l = printed().split(/\r?\n/).filter(x => x.trim() && !x.startsWith('TRY COPY: ')); return l.length ? `; the last it printed:\n${l.slice(-5).join('\n')}` : ' and it printed nothing'; };
while (!where) {
  await new Promise(r => setTimeout(r, EVERY));
  if (ended && (ended.code !== 0 || Date.now() - ended.at > AFTER_END)) break;   // a start command that ends well may have left the application running on its own
  const seen = [];
  for (const url of addresses()) {
    const port = Number(new URL(url).port || (url.startsWith('https') ? 443 : 80)); const kind = await (url.startsWith('https') ? open(url) : page(url));
    if (!kind) others.delete(port);
    else if (!others.has(port)) seen.push({ url, kind });
    else if (!told.has(port)) { told.add(port); say(`port ${port} was already in use by another program before the start: what answers there is not this copy`); }
  }
  if (seen.length) first ??= Date.now();
  // a page is what the owner opens; when only something else answers, a page still starting has a moment to come
  where = (seen.find(s => s.kind === 'page') ?? (first && Date.now() - first > SETTLE ? seen[0] : null))?.url ?? null;
  if (ended && ended.code !== 0) where = null;   // it ended meanwhile: what answered is not the copy
  if (!where && !slow && Date.now() - since > SLOW) { slow = true; say(`no address answers after ${SLOW / 60000} minutes; it is still starting${last()}`); }
}
if (where) say(`open ${where}`); else say(`it did not start (${ended.why})${last()}`);
if (where && !ended) { await new Promise(r => child.on('exit', r)); say(`it stopped (${ended.why})${last()}`); }
