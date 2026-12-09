import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { addStatement, sectionHeading, contextStatements, riskLines } from '../src/context.mjs';
import { reviewerPrompt } from '../src/checkpoint.mjs';
import { run, g, put, fakeLibrary, project } from './_init.helper.mjs';

const WHO = { GIT_AUTHOR_NAME: 'Owner', GIT_AUTHOR_EMAIL: 'o@o', GIT_COMMITTER_NAME: 'Owner', GIT_COMMITTER_EMAIL: 'o@o' };
const AGENTS = new URL('../agents/', import.meta.url);

// AC1: instructions, not code
test('AC1: Dev and Buddy are told to follow the project\'s own language, tone and form of address, and no language or form is named in the program', () => {
  const dev = fs.readFileSync(new URL('dev.md', AGENTS), 'utf8'), buddy = fs.readFileSync(new URL('buddy.md', AGENTS), 'utf8');
  assert.match(dev, /form of address/); assert.match(dev, /never mix two languages or two forms of address/);
  assert.match(buddy, /form of address/);
  for (const f of [dev, buddy, fs.readFileSync(new URL('../src/checkpoint.mjs', import.meta.url), 'utf8')]) for (const l of f.split('\n').filter(l => /form of address/.test(l))) assert.doesNotMatch(l, /\b(tuteo|voseo|usted|vos|tú)\b/i);
});
test('AC1: the reviewer is asked to list a text that mixes two forms of address or languages, with or without the agent session', () => {
  for (const agent of [true, false]) {
    const p = reviewerPrompt('req', 'diff', { agent });
    assert.match(p, /"mixed_voice"/); assert.match(p, /never mix two/); assert.match(p, /form of address/);
  }
});
test('AC1: a mixed text found by the reviewer is a problem of the work, not of how to try it', async () => {
  const src = fs.readFileSync(new URL('../src/checkpoint.mjs', import.meta.url), 'utf8');
  assert.match(src, /review\.mixed_voice\.length\) reasons\.push\('independent reviewer: a text mixes two forms of address or languages/);
});

// AC2: the template's .gitignore is merged
test('AC2: a profile that comes after a first init merges its .gitignore with the one there, and a second run changes nothing', () => {
  const { lib } = fakeLibrary({ scripts: null, pipelines: false });
  put(lib, { 'templates/x/.gitignore': 'node_modules/\ndist/\n.buddy/\n' }); g(lib, 'add -A'); g(lib, 'commit -q -m ignore');
  const d = project('shop'); const first = run(['init', '--no-profile', '--library', lib], d, { env: WHO }); assert.equal(first.status, 0, first.stderr);
  fs.appendFileSync(path.join(d, '.gitignore'), 'secrets.txt\n');   // a line the project wrote itself
  const before = fs.readFileSync(path.join(d, '.gitignore'), 'utf8'); assert.match(before, /^\.buddy\/$/m);
  const r = run(['init', '--profile', 'x', '--library', lib, '--host', 'none'], d, { env: WHO }); assert.equal(r.status, 0, r.stderr + r.stdout);
  const merged = fs.readFileSync(path.join(d, '.gitignore'), 'utf8');
  assert.ok(merged.startsWith(before), 'every line already there stays, in its order');
  assert.deepEqual(merged.slice(before.length).split('\n').filter(Boolean), ['node_modules/', 'dist/']);
  assert.equal(merged.split('\n').filter(l => l === '.buddy/').length, 1, '.buddy/ is never written twice');
  run(['init', '--profile', 'x', '--library', lib, '--host', 'none'], d, { env: WHO });
  assert.equal(fs.readFileSync(path.join(d, '.gitignore'), 'utf8'), merged);
});
test('AC2: a project whose first init wrote only .buddy/ and a template without that line end with it once', () => {
  const { lib } = fakeLibrary({ scripts: null, pipelines: false });
  put(lib, { 'templates/x/.gitignore': 'bin/\nobj/\n' }); g(lib, 'add -A'); g(lib, 'commit -q -m ignore');
  const d = project('shop'); run(['init', '--no-profile', '--library', lib], d, { env: WHO });
  assert.equal(fs.readFileSync(path.join(d, '.gitignore'), 'utf8'), '.buddy/\n');
  assert.equal(run(['init', '--profile', 'x', '--library', lib, '--host', 'none'], d, { env: WHO }).status, 0);
  assert.equal(fs.readFileSync(path.join(d, '.gitignore'), 'utf8'), '.buddy/\nbin/\nobj/\n');
});

// AC3: sections found through the names the header gives
const ES = (head = 'users_section: Usuarios\nrisk_section: Apetito de riesgo\n') => `---\nschema: buddy/context@0\ntitle: Contexto\nupdated: 2026-01-01\n${head}---\n# Contexto\n\n## Propósito\n- Vender fruta. \`human 2026-01-01\`\n\n## Usuarios\n- Compradores. \`assumed\`\n\n## Apetito de riesgo\n- Alto: perder pedidos. \`assumed\`\n`;
test('AC3: a context in the owner\'s language names its sections in the header and the answer of a library question (section "Users") lands in the one it names', () => {
  const r = addStatement(ES(), { section: 'Users', statement: 'Tenderos del barrio.', assumed: true, date: '2026-02-02' });
  assert.equal(r.section, 'Usuarios');
  assert.match(r.text, /## Usuarios\n- Compradores\. `assumed`\n- Tenderos del barrio\. `assumed`\n/);
  assert.equal(riskLines(contextStatements(ES().split('---\n').slice(2).join('---\n')), { risk_section: 'Apetito de riesgo' }).length, 1);
  assert.equal(sectionHeading({ users_section: 'Usuarios' }, 'Users'), 'Usuarios');
  assert.equal(sectionHeading('---\nusers_section: "Usuarios"\n', 'Users'), 'Usuarios');
});
test('AC3: a context without those names keeps working with the standard English headings, and a name nobody gave is still refused', () => {
  const en = '---\nschema: buddy/context@0\ntitle: t\nupdated: 2026-01-01\n---\n## Users\n- Buyers. `assumed`\n';
  assert.match(addStatement(en, { section: 'Users', statement: 'Shopkeepers.', assumed: true, date: '2026-02-02' }).text, /- Buyers\. `assumed`\n- Shopkeepers\. `assumed`\n/);
  assert.equal(sectionHeading({}, 'Users'), 'Users');
  assert.throws(() => addStatement(ES(''), { section: 'Users', statement: 'x' }), /no section "Users"/);   // Spanish headings and no header names: the program does not guess a translation
});
test('AC3: the quality goals section is still created in the heading the header names', () => {
  const t = ES('quality_section: Objetivos de calidad\n'); const r = addStatement(t, { section: 'Quality goals', statement: 'Rápido.', assumed: true, date: '2026-02-02' });
  assert.match(r.text, /## Objetivos de calidad\n- Rápido\. `assumed`/);
});
