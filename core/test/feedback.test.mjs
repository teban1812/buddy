import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync, execFileSync } from 'node:child_process';
import { reportLink, openLink, LINK_MAX, BUDDY_REPO } from '../src/feedback.mjs';
import { DEFAULT_LIBRARY, readProfiles } from '../src/init.mjs';

const BUDDY = fileURLToPath(new URL('../bin/buddy.mjs', import.meta.url));
const VERSION = JSON.parse(fs.readFileSync(new URL('../.claude-plugin/plugin.json', import.meta.url), 'utf8')).version;
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'fb-'));
// A private home for each test, so the per-user config never touches the real one.
const run = (args, cwd, home, extra = {}) => {
  const env = { ...process.env, HOME: home, USERPROFILE: home, ...extra }; delete env.BUDDY_FACTORY; Object.assign(env, extra);
  return spawnSync('node', [BUDDY, ...args], { encoding: 'utf8', cwd, env });
};
const project = () => { const d = path.join(tmp(), 'acme-shop'); fs.mkdirSync(d); execFileSync('git', ['init', '-q'], { cwd: d }); fs.mkdirSync(path.join(d, 'src')); return d; };

test('without a factory, feedback refuses and says how to set it; nothing is written', () => {
  const home = tmp(); const p = project();
  const r = run(['feedback', 'it broke'], p, home); assert.equal(r.status, 1);
  assert.match(r.stderr, /buddy feedback --factory <path>/); assert.match(r.stderr, /BUDDY_FACTORY/);
  assert.deepEqual(fs.readdirSync(p).sort(), ['.git', 'src']);
});
test('--factory is remembered per user; a line goes to the factory field log with date, project and version, nothing into the project', () => {
  const home = tmp(); const factory = tmp(); const p = project();
  const set = run(['feedback', '--factory', factory], p, home); assert.equal(set.status, 0, set.stderr);
  assert.equal(JSON.parse(fs.readFileSync(path.join(home, '.buddy/config.json'), 'utf8')).factory, path.resolve(factory));
  const r = run(['feedback', 'init asked twice | odd'], path.join(p, 'src'), home); assert.equal(r.status, 0, r.stderr);
  const log = fs.readFileSync(path.join(factory, 'docs/field-log.md'), 'utf8');
  assert.match(log, /^# Field log/); assert.match(log, /\| Date \| Project \| Buddy \| What happened \|/);
  assert.match(log, new RegExp(`\\n\\| \\d{4}-\\d{2}-\\d{2} \\| acme-shop \\| ${VERSION.replace(/\./g, '\\.')} \\| init asked twice \\\\\\| odd \\|\\n$`));
  run(['feedback', 'second'], p, home);
  assert.equal(fs.readFileSync(path.join(factory, 'docs/field-log.md'), 'utf8').match(/^\| \d{4}/gm).length, 2);
  assert.deepEqual(fs.readdirSync(p).sort(), ['.git', 'src']); assert.deepEqual(fs.readdirSync(path.join(p, 'src')), []);
});
test('BUDDY_FACTORY wins over the config; empty text and a missing factory folder are refused', () => {
  const home = tmp(); const configured = tmp(); const env = tmp(); const p = project();
  run(['feedback', '--factory', configured], p, home);
  const r = run(['feedback', 'from env'], p, home, { BUDDY_FACTORY: env }); assert.equal(r.status, 0, r.stderr);
  assert.ok(fs.existsSync(path.join(env, 'docs/field-log.md'))); assert.ok(!fs.existsSync(path.join(configured, 'docs/field-log.md')));
  assert.equal(run(['feedback', '   '], p, home).status, 1);
  assert.equal(run(['feedback', '--factory', path.join(home, 'nope')], p, home).status, 1);
  const gone = run(['feedback', 'x'], p, home, { BUDDY_FACTORY: path.join(home, 'nope') }); assert.equal(gone.status, 1); assert.match(gone.stderr, /does not exist/);
});

// report-from-any-computer: a report kept in a file and a form filled in that the person sends. No test opens a browser or uses the network.
const quiet = { BUDDY_BROWSER: 'none' };
const linkIn = out => new URL(/^https:\/\/\S+$/m.exec(out)[0]);
const reports = p => fs.readdirSync(path.join(p, '.buddy/reports')).map(f => fs.readFileSync(path.join(p, '.buddy/reports', f), 'utf8'));
const commit = d => { execFileSync('git', ['add', 'library.json'], { cwd: d }); execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'library'], { cwd: d }); };
// A project that follows the library at `address`.
const following = address => {
  const p = project(); fs.mkdirSync(path.join(p, 'docs/standards'), { recursive: true });
  fs.writeFileSync(path.join(p, 'docs/standards/ORIGIN.md'), `# Origin\n\n- Library: \`${address}\`\n- Version requested: \`v1.2.0\`\n- Commit: \`0123456789ab\`\n`);
  return p;
};
const library = (json, { remote = false } = {}) => {
  const d = tmp(); fs.writeFileSync(path.join(d, 'library.json'), JSON.stringify({ name: 'Acme rules', profiles: {}, ...json }));
  if (!remote) return d;
  execFileSync('git', ['init', '-q'], { cwd: d }); commit(d); return pathToFileURL(d).href;
};

test('AC1: a report about Buddy is kept in a file and fills a new issue of the public repository, without the project\'s name, with characters kept as written', () => {
  const home = tmp(); const p = following(DEFAULT_LIBRARY.url); const said = 'the panel says "no" & 100% #1: año';
  const r = run(['feedback', said, '--about', 'buddy', '--expected', 'the version', '--doing', 'opening it'], path.join(p, 'src'), home, quiet); assert.equal(r.status, 0, r.stderr);
  const u = linkIn(r.stdout); assert.equal(u.origin + u.pathname, `${BUDDY_REPO}/issues/new`);
  assert.equal(u.searchParams.get('title'), `Feedback: ${said}`);
  const body = u.searchParams.get('body'); assert.equal(body, reports(p)[0]);
  for (const s of ['**What you were doing**\nopening it', `**What happened**\n${said}`, '**What you expected**\nthe version', `**Buddy's version**\n${VERSION}`, "**The library**\nBuddy's default library, version v1.2.0"]) assert.ok(body.includes(s), s);
  assert.ok(!body.includes('acme-shop') && !u.href.includes('acme'), 'never the project\'s name');
  assert.match(r.stdout, /private/); assert.match(r.stdout, /Send the file to whoever maintains Buddy/); assert.ok(r.stdout.includes(path.join('.buddy', 'reports')));
  assert.equal(execFileSync('git', ['status', '--porcelain', '--', '.buddy'], { cwd: p, encoding: 'utf8' }), '', 'the report never goes into git');
  run(['feedback', 'again', '--about', 'buddy'], p, home, quiet); assert.equal(reports(p).length, 2);
  // an organisation's own library is not named on Buddy's public page
  const own = run(['feedback', 'x', '--about', 'buddy'], following('https://example.com/bigco/rules.git'), tmp(), quiet);
  assert.ok(linkIn(own.stdout).searchParams.get('body').includes("the organisation's own library, version v1.2.0")); assert.ok(!own.stdout.includes('example.com'));
});
test('AC3: a form is opened only when it says what it is about; with a factory the note stays one line and --form asks for the form', () => {
  const home = tmp(); const factory = tmp(); const p = project();
  const none = run(['feedback', 'it broke'], p, home, quiet); assert.equal(none.status, 1); assert.match(none.stderr, /--about buddy\|library[\s\S]*say why[\s\S]*change it/);
  assert.equal(run(['feedback', 'x', '--about', 'both'], p, home, quiet).status, 1);
  run(['feedback', '--factory', factory], p, home);
  const line = run(['feedback', 'small thing', '--about', 'buddy'], p, home, quiet); assert.equal(line.status, 0, line.stderr); assert.match(line.stdout, /noted in/); assert.ok(!fs.existsSync(path.join(p, '.buddy')));
  const asked = run(['feedback', 'x', '--form'], p, home, quiet); assert.equal(asked.status, 1); assert.match(asked.stderr, /--about/);
  const form = run(['feedback', 'big thing', '--form', '--about', 'buddy'], p, home, quiet); assert.equal(form.status, 0, form.stderr); assert.ok(linkIn(form.stdout));
  assert.equal(fs.readFileSync(path.join(factory, 'docs/field-log.md'), 'utf8').match(/^\| \d{4}/gm).length, 1);
});
test('AC2: a report about the library goes where its library.json says, read at its default branch', () => {
  const at = 'https://dev.azure.com/acme/Standards/_workitems/create/Task?%5BSystem.Tags%5D=feedback';
  for (const lib of [library({ reports: at }), library({ reports: at }, { remote: true })]) {
    const p = following(lib); const r = run(['feedback', 'rule <A> & "B"', '--about', 'library'], p, tmp(), quiet); assert.equal(r.status, 0, r.stderr);
    const u = linkIn(r.stdout); assert.equal(u.pathname, '/acme/Standards/_workitems/create/Task');
    assert.equal(u.searchParams.get('[System.Tags]'), 'feedback'); assert.equal(u.searchParams.get('[System.Title]'), 'Feedback: rule <A> & "B"');
    const html = u.searchParams.get('[System.Description]'); assert.ok(html.includes('<b>What happened</b><br>rule &lt;A&gt; &amp; &quot;B&quot;<br>'), html); assert.ok(html.includes('Acme rules, version v1.2.0'));
  }
});
test('AC2: the link for each kind of destination', () => {
  assert.equal(reportLink('https://github.com/acme/rules', 'T', 'a b').at, 'https://github.com/acme/rules/issues/new?title=T&body=a%20b');
  assert.equal(reportLink('https://github.com/acme/rules/issues/', 'T', 'b').at, 'https://github.com/acme/rules/issues/new?title=T&body=b');
  assert.match(reportLink('https://acme.visualstudio.com/P/_workitems/create/Bug', 'T', 'b').at, /\/Bug\?\[System\.Title\]=T&\[System\.Description\]=b$/);
  assert.deepEqual(reportLink('https://example.com/help', 'T', 'b'), { kind: 'page', at: 'https://example.com/help', cut: false });
  assert.deepEqual(reportLink('mailto:rules@acme.com', 'T', 'b'), { kind: 'contact', at: 'rules@acme.com', cut: false });
  assert.equal(reportLink('Ask Ana: the standards team', 'T', 'b').kind, 'contact');
});
test('a link too long carries the text cut and says the rest is in the file', () => {
  for (const at of ['https://github.com/acme/rules', 'https://dev.azure.com/a/b/_workitems/create/Task']) {
    const link = reportLink(at, 'T', 'é&😀 '.repeat(3000)); assert.equal(link.cut, true);
    assert.ok(link.at.length <= LINK_MAX && link.at.length > LINK_MAX - 200, String(link.at.length)); assert.match(decodeURIComponent(link.at), /the rest is in the report file/);
  }
});
test('AC4: with no destination, an unreachable library or no library, the report stays in a file and says whom to send it to', () => {
  const gone = pathToFileURL(path.join(tmp(), 'nope')).href;
  for (const [lib, says] of [[library({}), /does not say where its reports go[\s\S]*Send the file to whoever maintains the library Acme rules \(/], [gone, /could not be read[\s\S]*Send the file to whoever maintains the library nope \(file:/],
    [library({ reports: 'http://acme.com' }), /"reports", and it must be an https link or a contact[\s\S]*Send the file to whoever maintains the library Acme rules/],
    [library({ reports: 'rules@acme.com' }), /Send the file to rules@acme\.com/]]) {
    const p = following(lib); const r = run(['feedback', 'x', '--about', 'library'], p, tmp(), quiet); assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, says); assert.ok(!/^https:/m.test(r.stdout)); assert.equal(reports(p).length, 1);
  }
  const plain = tmp(); const home = tmp(); const r = run(['feedback', 'x', '--about', 'library'], plain, home, quiet);
  assert.match(r.stdout, /follows no library/); assert.equal(fs.readdirSync(path.join(home, '.buddy/reports')).length, 1); assert.deepEqual(fs.readdirSync(plain), []);
});
test('library.json: "reports" is an https link or a contact; a wrong one is no destination, and never keeps the library from being read', () => {
  for (const ok of ['https://github.com/a/b', 'mailto:a@b.com', 'Ana (Standards)']) assert.equal(readProfiles(library({ reports: ok })).reports, ok);
  for (const bad of ['http://x.com', 'javascript:alert(1)', 'file:///etc', '', 7]) { const r = readProfiles(library({ reports: bad })); assert.equal(r.reports, undefined, String(bad)); assert.match(r.reportsWrong, /"reports"/); }
});
test('the browser is opened without a shell, and it says when it could not', () => {
  const url = 'https://github.com/a/b?title=x&body=%22'; const calls = [];
  const opens = status => (cmd, args, opts) => { calls.push([cmd, args, opts.shell]); return { status }; };
  for (const platform of ['win32', 'darwin', 'linux']) assert.equal(openLink(url, { platform, run: opens(0), env: {} }), true);
  assert.deepEqual(calls, [['rundll32', ['url.dll,FileProtocolHandler', url], undefined], ['open', [url], undefined], ['xdg-open', [url], undefined]]);
  assert.equal(openLink(url, { platform: 'linux', run: () => ({ error: new Error('ENOENT'), status: null }), env: {} }), false);
  assert.equal(openLink(url, { run: opens(0), env: { BUDDY_BROWSER: 'none' } }), false); assert.equal(calls.length, 3);
});
