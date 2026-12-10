import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { privateNames, nameIn, ABSENT } from './private-names.mjs';
import { skillWithRefs } from './_instructions.helper.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SKILL = path.join(ROOT, 'core', 'skills', 'milestone-review', 'SKILL.md');
const GUIDE = path.join(ROOT, 'docs', 'guide', 'review-and-uat.md');
const CHANGELOG = path.join(ROOT, 'CHANGELOG.md');
const EXPLAINER_MD = path.join(ROOT, 'docs', 'explainer.md');
const EXPLAINER_HTML = path.join(ROOT, 'docs', 'explainer.html');
const PERSONAL = /(?:\/Users\/|\/home\/|\b[A-Za-z]:(?:\\{1,2}|\/)Users(?:\\{1,2}|\/))(?![<$%{])[A-Za-z0-9][\w.-]*/;

test('AC1: milestone-review/SKILL.md and docs/guide/review-and-uat.md require updating CHANGELOG.md at milestone close', () => {
  const skill = skillWithRefs('milestone-review');   // the release notes moved with their text into the skill's references/release-notes.md (lighten-what-the-model-reads)
  assert.match(fs.readFileSync(SKILL, 'utf8'), /references\/release-notes\.md/);
  const guide = fs.readFileSync(GUIDE, 'utf8');

  for (const text of [skill, guide]) {
    assert.match(text, /CHANGELOG\.md/);
    assert.match(text, /known issues/i);
  }
  assert.match(skill, /creating it if/i);
  assert.match(skill, /plain.*user-facing|user-facing/i);
  assert.match(guide, /plain.*user-facing|user-facing/i);
});

test('AC2: CHANGELOG.md covers 0.1.0 through 0.7.0 with zero private names or personal paths', (t) => {
  const text = fs.readFileSync(CHANGELOG, 'utf8');
  for (const v of ['0.7.0 (2026-12-10)', '0.6.0 (2026-12-09)', '0.5.0', '0.4.0', '0.3.0', '0.2.0', '0.1.1', '0.1.0']) {
    assert.ok(text.includes(v), `CHANGELOG.md missing version ${v}`);
  }
  const personalMatches = text.split('\n').flatMap((l, i) => (PERSONAL.test(l) ? [`CHANGELOG.md:${i + 1}: ${l.trim()}`] : []));
  assert.deepEqual(personalMatches, []);

  const names = privateNames();
  if (!names) { t.skip(ABSENT); return; }
  const bad = text.split('\n').flatMap((l, i) => {
    const n = nameIn(names, l);
    return n ? [`CHANGELOG.md:${i + 1}: ${n}`] : [];
  });
  assert.deepEqual(bad, []);
});

test('AC3: docs/explainer.md links to CHANGELOG.md and does not duplicate a version-by-version pseudo-changelog', () => {
  const md = fs.readFileSync(EXPLAINER_MD, 'utf8');
  assert.match(md, /\[CHANGELOG\.md\]\(\.\.\/CHANGELOG\.md\)/);
  // No version-by-version pseudo-changelog bullet list
  assert.doesNotMatch(md, /^- \*\*0\.5\.0:\*\*/m);
  assert.doesNotMatch(md, /^- \*\*0\.4\.0:\*\*/m);
  assert.doesNotMatch(md, /^- \*\*0\.3\.0 & 0\.2\.0:\*\*/m);
});

test('AC3 (workshop): docs/explainer.html removes the version-by-version pseudo-changelog and points to CHANGELOG.md in ES and EN', (t) => {
  if (!fs.existsSync(EXPLAINER_HTML)) { t.skip('docs/explainer.html lives in the workshop only'); return; }
  const html = fs.readFileSync(EXPLAINER_HTML, 'utf8');
  assert.match(html, /CHANGELOG\.md/);
  assert.doesNotMatch(html, /anterior · 0\.2\.0/);
  assert.doesNotMatch(html, /earlier · 0\.2\.0/);
  assert.doesNotMatch(html, /publicada · 0\.4\.0/);
  assert.doesNotMatch(html, /released · 0\.4\.0/);
  assert.doesNotMatch(html, /publicada · 0\.5\.0/);
  assert.doesNotMatch(html, /released · 0\.5\.0/);
});
