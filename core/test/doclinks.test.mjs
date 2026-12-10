import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { linksIn, brokenLinks } from './doc-links.mjs';

// check-documentation-links: a link of the documentation to a file that is not there fails the suite (AC2), and stops the public copy (AC1).
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const onDisk = root => to => fs.existsSync(path.join(root, to));

test('AC2: what is a link to a file, and what is not checked: code blocks, inline code, web pages, mailto and anchors only', () => {
  const t = ['See [the guide](docs/guide/README.md#start) and [ref][g].', '```', '[in a block](nowhere.md)', '```', 'Inline `[code](nowhere.md)`, [web](https://example.com/x.md), [mail](mailto:a@b.c), [up](#top).',
    '[g]: ../other%20file.md', '~~~md', '[fenced](gone.md)', '~~~', '[after](<with space.md> "title")'].join('\n');
  assert.deepEqual(linksIn(t), [{ line: 1, target: 'docs/guide/README.md' }, { line: 6, target: '../other file.md' }, { line: 10, target: 'with space.md' }]);
});

// AC2, the suite itself: every markdown file of this repository, but Buddy's records (docs/buddy/) and the test fixtures (X2)
const SKIP = /^(docs\/buddy\/|core\/evals\/fixture\/|core\/test\/)/;
function tracked(root) { try { return execFileSync('git', ['ls-files', '-z', '--', '*.md'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean); } catch { return null; } }
const files = tracked(ROOT);
test('AC2: no markdown file of this repository links to a file that does not exist', { skip: !files ? 'not a git repository: the files to check cannot be listed' : !fs.existsSync(path.join(ROOT, 'docs', 'buddy')) ? "the workshop's own records are not in the public copy" : false }, () => {
  const mine = files.filter(f => !SKIP.test(f) && fs.existsSync(path.join(ROOT, f)));
  assert.ok(mine.length > 50, `${mine.length} files read`);
  const bad = brokenLinks(mine, f => fs.readFileSync(path.join(ROOT, f), 'utf8'), onDisk(ROOT));
  assert.deepEqual(bad, [], `links that lead nowhere; point each to a real file or write it as code:\n  ${bad.join('\n  ')}`);
});
test('AC2: a guide that links to a file that does not exist is named with its line; pointing it to a real file passes', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'links-')); fs.mkdirSync(path.join(d, 'docs', 'guide'), { recursive: true });
  fs.writeFileSync(path.join(d, 'docs/guide/discovery.md'), '# Discovery\n'); const g = path.join(d, 'docs/guide/working-alone.md');
  fs.writeFileSync(g, '# Alone\n\nSee [the steps](steps.md).\n'); const read = f => fs.readFileSync(path.join(d, f), 'utf8');
  assert.deepEqual(brokenLinks(['docs/guide/working-alone.md'], read, onDisk(d)), ['docs/guide/working-alone.md:3: the link to steps.md points to a file that does not exist']);
  fs.writeFileSync(g, '# Alone\n\nSee [the steps](discovery.md).\n'); assert.deepEqual(brokenLinks(['docs/guide/working-alone.md'], read, onDisk(d)), []);
});

// AC1: publishing the public copy (the workshop's tooling, not in the public copy itself)
const TOOL = path.join(ROOT, 'tooling', 'publish-public.mjs');
const NO_TOOL = { skip: fs.existsSync(TOOL) ? false : 'the publishing tool lives in the workshop, not in the public copy' };
const G = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
function workshop(readme) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-')); G(d, 'init', '-q');
  const put = { 'core/bin/buddy.mjs': 'x\n', 'docs/guide/discovery.md': '# Discovery\n', 'docs/research/2026-12-10-agile-manifesto-and-ai.md': '# Research\n', 'tooling/private-names.txt': '# none\nAcmeCorp\n', 'README.md': readme };
  for (const [f, t] of Object.entries(put)) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), t); }
  G(d, 'add', '-A'); G(d, 'commit', '-qm', 'w'); return d;
}
function clone() { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pub-')); G(d, 'init', '-q'); G(d, 'remote', 'add', 'origin', 'https://github.com/teban1812/buddy.git'); return d; }
test('AC1, the example that does not meet it: the README linking to docs/research/... is refused, naming the file and line, and nothing is written', NO_TOOL, async () => {
  const { publish } = await import(pathToFileURL(TOOL).href); const pub = clone();
  assert.throws(() => publish(workshop('# Buddy\n\nWhy: [the research](docs/research/2026-12-10-agile-manifesto-and-ai.md).\nAnd [a ghost](docs/guide/ghost.md).\n'), pub),
    e => e.message.includes('README.md:3: the link to docs/research/2026-12-10-agile-manifesto-and-ai.md points to docs/research/2026-12-10-agile-manifesto-and-ai.md, which is not in the public copy')
      && e.message.includes('README.md:4: the link to docs/guide/ghost.md points to docs/guide/ghost.md, which does not exist'));
  assert.deepEqual(fs.readdirSync(pub), ['.git']);
});
test('AC1, the example that meets it: a link to docs/guide/discovery.md passes, and so does a web link', NO_TOOL, async () => {
  const { publish } = await import(pathToFileURL(TOOL).href); const pub = clone();
  const r = publish(workshop('# Buddy\n\nStart with [discovery](docs/guide/discovery.md) or [the site](https://example.com/docs/research/x.md).\n'), pub);
  assert.ok(r.files.includes('README.md') && fs.existsSync(path.join(pub, 'docs/guide/discovery.md')));
});
