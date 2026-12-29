import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { tmp, run, g, put, project } from './_init.helper.mjs';
import { readPin, newestTag, unreadable, libraryNews, libraryDifference, buddyNews, buddyVersions, libraryFollowed } from '../src/libupdate.mjs';
import { buddyNewsText, libraryNewsText, azureOther } from '../src/digest.mjs';

// update-from-library: a project told when its library publishes a new version, and moved to it (or kept) when the owner decides. Local libraries
// with version tags in temporary folders only: never the network, never the user's own home.
const WHO = { GIT_AUTHOR_NAME: 'Owner', GIT_AUTHOR_EMAIL: 'o@o', GIT_COMMITTER_NAME: 'Owner', GIT_COMMITTER_EMAIL: 'o@o' };
const V1 = {
  'library.json': JSON.stringify({ name: 'Acme', contract: 2, default_profile: 'x', profiles: { x: 'one line' } }),
  'questions/general.md': '---\nquestions:\n  - id: Q-LANG\n    text: In which language?\n    why: "standards.md: the language"\n    section: Constraints\n    fills: doc_language\n---\n',
  'standards/general/standards.md': '---\nlifecycle: evergreen\n---\n# General standards\nDocumentation is written in {{doc_language}}.\nRule A.\n',
  'standards/general/design.md': '---\nlifecycle: evergreen\n---\n# Design rules\nOne.\n',
  'standards/x/rules.md': '# Stack rules\nOne.\n',
  'standards/x/quality-goals.md': '---\nlifecycle: evergreen\n---\n# Quality goals of x\nQG-1.\n',
  'standards/x/prerequisites.md': '---\nlifecycle: birth\n---\n# Prerequisites of x\nNode 24.\n',
  'templates/x/README.md': '# BuddyApp v1\n',
  'normative/index.md': '---\ndocuments:\n  - id: SCS\n    title: Secure coding\n    version: v1.0\n    link: https://example.com/scs\n---\n# Normative documents\n',
  'prompts/review/SKILL.md': '---\nname: review\ndescription: Reviews before a test environment\nprofiles: [x]\n---\n# Review\nCheck one.\n',
  'templates/x/package.json': JSON.stringify({ name: 'buddy-app', private: true, scripts: { validate: 'node -e 0' } }) + '\n',
};
// v1.1.0 changes one general standard, the profile's quality goals (evergreen), its stack rules and prerequisites (born with the project) and the base application.
const V2 = {
  'standards/general/standards.md': '---\nlifecycle: evergreen\n---\n# General standards\nDocumentation is written in {{doc_language}}.\nRule A.\nRule B, new in 1.1.\n',
  'standards/x/quality-goals.md': '---\nlifecycle: evergreen\n---\n# Quality goals of x\nQG-1.\nQG-2.\n',
  'standards/x/rules.md': '# Stack rules\nTwo.\n', 'standards/x/prerequisites.md': '---\nlifecycle: birth\n---\n# Prerequisites of x\nNode 26.\n',
  'templates/x/README.md': '# BuddyApp v2\n',
  'normative/index.md': '---\ndocuments:\n  - id: SCS\n    title: Secure coding\n    version: v2.0\n    link: https://example.com/scs\n---\n# Normative documents\n',
  'prompts/review/SKILL.md': '---\nname: review\ndescription: Reviews before a test environment\nprofiles: [x]\n---\n# Review\nCheck one.\nCheck two.\n',
};
function library() {
  const lib = fs.mkdtempSync(path.join(tmp(), 'lib-')); g(lib, 'init -q'); put(lib, V1); g(lib, 'add -A'); g(lib, 'commit -q -m v1'); g(lib, 'tag v1.0.0');
  return lib;
}
const publish = (lib, files, tag) => { put(lib, files); g(lib, 'add -A'); g(lib, `commit -q -m ${tag}`); g(lib, `tag ${tag}`); };
function born(lib, name = 'shop') {
  const d = project(name); const answers = path.join(tmp(), 'answers.json'); fs.writeFileSync(answers, JSON.stringify({ 'Q-LANG': 'Spanish' }));
  const r = run(['init', '--library', lib, '--version', 'v1.0.0', '--profile', 'x', '--host', 'none', '--answers', answers], d, { env: WHO }); assert.equal(r.status, 0, r.stderr + r.stdout);
  // an accepted change of the project, which an update never reopens
  put(d, { 'docs/buddy/backlog/2026-11-01-done/change.md': '---\nstatus: accepted\n---\n# done\n' }); g(d, 'add -A'); g(d, 'commit -q -m accepted');
  return d;
}
const read = (d, f) => fs.readFileSync(path.join(d, f), 'utf8');
const NOW = '2026-11-26T10:00:00Z', LATER = '2026-11-27T11:00:00Z';

test('step 1: the project knows the library and version it was born from, and which of its files follow the library', () => {
  const lib = library(); const d = born(lib);
  const pin = readPin(d); assert.equal(pin.library, lib); assert.equal(pin.version, 'v1.0.0'); assert.equal(pin.profile, 'x');
  publish(lib, V2, 'v1.1.0');
  const diff = libraryDifference(d, pin, 'v1.1.0');
  // evergreen only (the standards that say so, the normative index, the saved prompts): never the stack rules, the prerequisites or the base application
  assert.deepEqual(diff.changes.map(c => c.rel), ['.agents/skills/review/SKILL.md', 'docs/standards/general/standards.md', 'docs/standards/normative.md', 'docs/standards/x/quality-goals.md']);
  assert.equal(diff.changes[1].title, 'General standards'); assert.equal(diff.changes[1].kind, 'changed'); assert.ok(diff.changes.every(c => !c.drift));
  assert.match(diff.changes[1].text, /Documentation is written in Spanish\.\nRule A\.\nRule B, new in 1\.1\.\n$/);   // the project's answer stays in the new version
});

test('AC1: when the library publishes a new version, the digest and the board say so and which standard changed; the base application is not listed', () => {
  const lib = library(); const d = born(lib);
  assert.equal(libraryNews(d, NOW), null, 'at the latest version: nothing to say');
  const quiet = run(['digest'], d); assert.equal(quiet.status, 0, quiet.stderr); assert.doesNotMatch(quiet.stdout, /new version/);
  fs.rmSync(path.join(d, '.buddy', 'library-check.json'), { force: true });
  publish(lib, V2, 'v1.1.0');
  for (const cmd of ['digest', 'board']) {
    const r = run([cmd], d); assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /Your library has a new version: v1\.1\.0 \(the project follows v1\.0\.0\)/);
    assert.match(r.stdout, /General standards \(docs\/standards\/general\/standards\.md\): changed/);
    assert.match(r.stdout, /Quality goals of x \(docs\/standards\/x\/quality-goals\.md\): changed/);
    assert.doesNotMatch(r.stdout, /README|BuddyApp|Prerequisites of x|Stack rules/);
    assert.match(r.stdout, /buddy library update/);
  }
});

test('A2: the latest version is asked at most once a day', () => {
  const lib = library(); const d = born(lib); publish(lib, V2, 'v1.1.0');
  assert.equal(libraryNews(d, NOW).latest, 'v1.1.0');
  publish(lib, { 'standards/general/design.md': '---\nlifecycle: evergreen\n---\n# Design rules\nTwo.\n' }, 'v1.2.0');
  assert.equal(libraryNews(d, '2026-11-26T20:00:00Z').latest, 'v1.1.0', 'the same day: the answer kept in .buddy/');
  assert.equal(libraryNews(d, LATER).latest, 'v1.2.0', 'a day later: asked again');
  assert.match(read(d, '.gitignore'), /^\.buddy\/$/m);
  const gone = path.join(tmp(), 'moved-away'); fs.renameSync(lib, gone);
  assert.equal(libraryNews(d, '2026-11-29T11:00:00Z').unreadable, 'missing', 'a library whose address no longer exists is said (say-when-library-unreadable)');
  const r = run(['digest'], d); assert.equal(r.status, 0, r.stderr);
});

// say-when-library-unreadable: why the library could not be read is kept in the daily check and said in one line, unless there is no internet.
// git's own words are stubbed (never a real address that needs credentials).
const failing = said => () => { throw Object.assign(new Error(`could not read the versions of the library: ${said}`), { git: said }); };
const AZURE = "fatal: could not read Username for 'https://dev.azure.com': terminal prompts disabled";
test('AC1: a library that asks for credentials is said once a day in one line, with the reason and what to do', () => {
  const d = born(library()); const n = libraryNews(d, NOW, failing(AZURE));
  assert.equal(n.unreadable, 'credentials');
  const text = libraryNewsText(n).trim(); assert.equal(text.split('\n').length, 1, text);
  assert.match(text, /^Buddy could not ask your library for new versions: it asks for credentials\./);
  assert.match(text, /sign in/i); assert.match(text, /git ls-remote/);
  assert.equal(libraryNews(d, '2026-11-26T20:00:00Z', () => 'v9.9.9').unreadable, 'credentials', 'the same day: the kept answer, not asked again');
});

test('step 3: an Azure DevOps library that asks for credentials names its other form of address, both ways', () => {
  const dev = 'https://dev.azure.com/contoso/Shop/_git/team-library', vs = 'https://contoso.visualstudio.com/Shop/_git/team-library';
  assert.equal(azureOther(dev), vs); assert.equal(azureOther(vs), dev); assert.equal(azureOther('https://contoso@dev.azure.com/contoso/Shop/_git/team-library'), vs);
  assert.equal(azureOther('https://github.com/o/lib'), null);
  const line = libraryNewsText({ library: dev, unreadable: 'credentials', said: AZURE }).trim(); assert.equal(line.split('\n').length, 1);
  assert.ok(line.includes(`Azure DevOps also gives this library the address ${vs}, which may already have your credentials if it is the one you use daily`), line);
  assert.ok(libraryNewsText({ library: vs, unreadable: 'credentials', said: AZURE }).includes(dev));
  assert.doesNotMatch(libraryNewsText({ library: 'https://github.com/o/lib', unreadable: 'credentials', said: AZURE }), /Azure/);
});

test('AC1: a project with no internet shows nothing', () => {
  for (const said of ["fatal: unable to access 'https://dev.azure.com/o/p/_git/lib/': Could not resolve host: dev.azure.com", 'spawnSync git ETIMEDOUT', "fatal: unable to access 'https://x/': Failed to connect to x port 443 after 75001 ms: Operation timed out"]) {
    const d = born(library()); const n = libraryNews(d, NOW, failing(said));
    assert.equal(n, null, said); assert.equal(libraryNewsText(n), '');
  }
});

test('AC1 and AC2: the board and the digest say a library address that does not exist; once it can be read, the line goes and a newer version is offered', () => {
  const lib = library(); const d = born(lib); publish(lib, V2, 'v1.1.0');
  const gone = path.join(tmp(), 'moved-away'); fs.renameSync(lib, gone);
  for (const cmd of ['board', 'digest']) {
    const r = run([cmd], d); assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout.match(/Buddy could not ask your library for new versions/g)?.length, 1, r.stdout);
    assert.match(r.stdout, /Buddy could not ask your library for new versions: its address does not exist: /);
  }
  fs.renameSync(gone, lib); fs.rmSync(path.join(d, '.buddy', 'library-check.json'));   // the next day's check
  for (const cmd of ['board', 'digest']) {
    const r = run([cmd], d); assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(r.stdout, /could not ask your library/); assert.match(r.stdout, /Your library has a new version: v1\.1\.0/);
  }
});

test('AC2: buddy library update shows only the evergreen difference; with the owner\'s yes it applies it, moves the pin and leaves the rest untouched', () => {
  const lib = library(); const d = born(lib); publish(lib, V2, 'v1.1.0');
  const keep = ['README.md', 'docs/standards/x/rules.md', 'docs/standards/x/prerequisites.md', 'docs/buddy/backlog/2026-11-01-done/change.md', 'docs/context.md'].map(f => [f, read(d, f)]);
  const show = run(['library', 'update'], d); assert.equal(show.status, 0, show.stderr);
  assert.match(show.stdout, /From v1\.0\.0 to v1\.1\.0 of the library Acme/);
  assert.match(show.stdout, /General standards \(docs\/standards\/general\/standards\.md\): changed\n(.*\n)*    \+Rule B, new in 1\.1\./);
  assert.doesNotMatch(show.stdout, /BuddyApp v2|Node 26|Two\./);
  assert.match(show.stdout, /buddy library update --apply --by owner/);
  assert.doesNotMatch(read(d, 'docs/standards/general/standards.md'), /Rule B/, 'showing writes nothing');
  const refused = run(['library', 'update', '--apply'], d); assert.equal(refused.status, 1); assert.match(refused.stderr, /--by owner/);
  const head = g(d, 'rev-parse HEAD').trim();
  const r = run(['library', 'update', '--apply', '--by', 'owner'], d, { env: WHO }); assert.equal(r.status, 0, r.stderr);
  assert.match(read(d, 'docs/standards/general/standards.md'), /Documentation is written in Spanish\.\nRule A\.\nRule B, new in 1\.1\.\n$/);
  assert.match(read(d, 'docs/standards/x/quality-goals.md'), /QG-2/); assert.match(read(d, 'docs/standards/normative.md'), /v2\.0/); assert.match(read(d, '.agents/skills/review/SKILL.md'), /Check two/);
  for (const [f, was] of keep) assert.equal(read(d, f), was, `${f} is untouched`);
  assert.match(read(d, 'docs/standards/ORIGIN.md'), /^- Version requested: `v1\.1\.0`/m);
  assert.equal(readPin(d).version, 'v1.1.0');
  assert.equal(g(d, 'status --porcelain').trim(), '', 'the move is committed');
  assert.notEqual(g(d, 'rev-parse HEAD').trim(), head);
  assert.equal(libraryNews(d, LATER), null, 'at the new version: nothing to say');
});

test('AC2: a standard the project edited is shown and kept, unless the owner takes the library\'s version with --force-file', () => {
  const lib = library(); const d = born(lib); publish(lib, V2, 'v1.1.0');
  const f = 'docs/standards/general/standards.md'; fs.appendFileSync(path.join(d, f), 'Our own rule.\n'); g(d, 'commit -q -am ours');
  const show = run(['library', 'update'], d); assert.equal(show.status, 0, show.stderr);
  assert.match(show.stdout, /docs\/standards\/general\/standards\.md\): changed; the project edited it: kept as it is unless you add --force-file docs\/standards\/general\/standards\.md/);
  const r = run(['library', 'update', '--apply', '--by', 'owner'], d, { env: WHO }); assert.equal(r.status, 0, r.stderr);
  assert.match(read(d, f), /Our own rule\.\n$/); assert.doesNotMatch(read(d, f), /Rule B/);
  assert.match(read(d, 'docs/standards/x/quality-goals.md'), /QG-2/);
  const e = born(lib, 'other'); fs.appendFileSync(path.join(e, f), 'Our own rule.\n'); g(e, 'commit -q -am ours');
  const bad = run(['library', 'update', '--apply', '--by', 'owner', '--force-file', 'docs/standards/x/rules.md'], e, { env: WHO }); assert.equal(bad.status, 1); assert.match(bad.stderr, /docs\/standards\/x\/rules\.md is not a file the project edited/);
  const forced = run(['library', 'update', '--apply', '--by', 'owner', '--force-file', f], e, { env: WHO }); assert.equal(forced.status, 0, forced.stderr);
  assert.match(read(e, f), /Rule B, new in 1\.1\.\n$/);
});

test('AC3: moving or staying is recorded as the owner\'s decision, with its date and both versions', () => {
  const lib = library(); const d = born(lib); publish(lib, V2, 'v1.1.0');
  const adrs = dir => fs.readdirSync(path.join(dir, 'docs/decisions')).map(n => read(dir, `docs/decisions/${n}`));
  const before = adrs(d).length;
  assert.equal(run(['library', 'update', '--apply', '--by', 'owner'], d, { env: WHO }).status, 0);
  const moved = adrs(d).find(t => /title: "?Move to version v1\.1\.0/.test(t)); assert.ok(moved, adrs(d).join('\n---\n')); assert.equal(adrs(d).length, before + 1);
  assert.match(moved, /^date: \d{4}-\d{2}-\d{2}$/m); assert.match(moved, /decided_by: human/); assert.match(moved, /from version v1\.0\.0 to version v1\.1\.0/);
  assert.match(moved, /docs\/standards\/general\/standards\.md/);
  const e = born(lib, 'other');
  const no = run(['library', 'update', '--stay'], e); assert.equal(no.status, 1); assert.match(no.stderr, /--by owner/);
  const s = run(['library', 'update', '--stay', '--by', 'owner', '--why', 'we deliver first'], e, { env: WHO }); assert.equal(s.status, 0, s.stderr);
  const stayed = adrs(e).find(t => /title: "?Stay at version v1\.0\.0/.test(t)); assert.ok(stayed);
  assert.match(stayed, /decided_by: human/); assert.match(stayed, /stay at version v1\.0\.0 rather than move to version v1\.1\.0, because we deliver first/);
  assert.equal(readPin(e).version, 'v1.0.0'); assert.doesNotMatch(read(e, 'docs/standards/general/standards.md'), /Rule B/);
  assert.equal(g(e, 'status --porcelain').trim(), '', 'the decision is committed');
  assert.equal(libraryNews(e, LATER), null, 'the version the owner stayed away from is not announced again');
  publish(lib, { 'standards/general/design.md': '---\nlifecycle: evergreen\n---\n# Design rules\nTwo.\n' }, 'v1.2.0');
  assert.equal(libraryNews(e, '2026-11-29T11:00:00Z').latest, 'v1.2.0', 'a newer one is');
});

// AC4 (R320): the rules a version brings. A rules table, the template's own Semgrep rules (which follow the library), and older code that
// breaks the rule the next version adds.
const TABLE = rows => `---\nlifecycle: evergreen\n---\n# Security rules\n\n| Id | Zone | Rule | Checked by | Prevents |\n| :-- | :-- | :-- | :-- | :-- |\n${rows.join('\n')}\n`;
const SEC1 = '| SEC-1 | must | No secret in the repository. | program: gitleaks; reviewer | leaked credentials |';
const EVAL = 'rules:\n  - id: no-eval\n    languages: [javascript]\n    severity: ERROR\n    message: eval runs text as code (SEC-9)\n    pattern: eval($X)\n';
function rulesLibrary() {
  const lib = fs.mkdtempSync(path.join(tmp(), 'lib-')); g(lib, 'init -q');
  put(lib, { ...V1, 'standards/general/security.md': TABLE([SEC1]), 'templates/x/.semgrep/buddy.yml': 'rules: []\n', 'templates/x/src/old.js': 'eval(input);\n' });
  g(lib, 'add -A'); g(lib, 'commit -q -m v1'); g(lib, 'tag v1.0.0'); return lib;
}
const SEC9 = "| SEC-9 | must | No `eval` of text: it's code nobody wrote. | program: Semgrep (.semgrep/); reviewer; fixes what exists | code injected through text |";
const NEXT = { 'standards/general/security.md': TABLE([SEC1, SEC9, '| SEC-10 | prefer | Short functions. | reviewer | unreadable code |', '| SEC-11 | must | Errors are logged. | reviewer | failures nobody sees |']), 'templates/x/.semgrep/no-eval.yml': EVAL };

test('AC4: an update names the new must rules, records their arrival and the baseline, and proposes a change for the one marked "fixes what exists"', () => {
  const lib = rulesLibrary(); const d = born(lib); publish(lib, NEXT, 'v1.1.0');
  const show = run(['library', 'update'], d); assert.equal(show.status, 0, show.stderr);
  assert.match(show.stdout, /New or reworded must rules[^\n]*\n  - SEC-9 \(docs\/standards\/general\/security\.md\): No `eval` of text/);
  assert.match(show.stdout, /  - SEC-11 \(docs\/standards\/general\/security\.md\)/);
  assert.doesNotMatch(show.stdout, /  - SEC-(1|10) \(/, 'a rule already there, unchanged, and a new prefer rule are not arriving');
  assert.match(show.stdout, /\.semgrep\/no-eval\.yml\): added/, "the template's Semgrep rules follow the library");
  const before = g(d, 'rev-parse HEAD').trim();
  const r = run(['library', 'update', '--apply', '--by', 'owner'], d, { env: WHO }); assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /New or reworded must rules: SEC-9, SEC-11/);
  const origin = read(d, 'docs/standards/ORIGIN.md');
  assert.match(origin, new RegExp(`^- Rules arriving with \`v1\\.1\\.0\` on \\d{4}-\\d{2}-\\d{2}: SEC-9, SEC-11; they bind the code written from this move on.*\`${before}\``, 'm'));
  assert.equal(read(d, '.semgrep-baseline').split('\n')[0], before, 'the baseline is the commit before the move');
  assert.match(read(d, '.semgrep/no-eval.yml'), /no-eval/);
  // SEC-9 is marked "fixes what exists": the change is proposed, not created; SEC-11 is not marked: nothing proposed for it
  assert.match(r.stdout, /buddy start 'Bring the older code in line with SEC-9' --request '[^\n]*No `eval` of text: it'\\''s code nobody wrote\.[^\n]*'/);
  assert.doesNotMatch(r.stdout, /in line with SEC-11/);
  assert.equal(fs.existsSync(path.join(d, 'docs/buddy/backlog')) && fs.readdirSync(path.join(d, 'docs/buddy/backlog')).some(n => /sec-9|older-code/.test(n)), false, 'nothing created without the owner');
  const adr = fs.readdirSync(path.join(d, 'docs/decisions')).map(n => read(d, `docs/decisions/${n}`)).find(t => /title: "?Move to version v1\.1\.0/.test(t));
  assert.match(adr, /SEC-9, SEC-11/);
  assert.equal(g(d, 'status --porcelain').trim(), '', 'the arrival and the baseline are committed with the move');
});

test('AC4: an update with no new must rule records no arrival and no baseline', () => {
  const lib = rulesLibrary(); const d = born(lib);
  publish(lib, { 'standards/general/security.md': TABLE([SEC1, '| SEC-10 | prefer | Short functions. | reviewer | unreadable code |']) }, 'v1.1.0');
  const r = run(['library', 'update', '--apply', '--by', 'owner'], d, { env: WHO }); assert.equal(r.status, 0, r.stderr);
  assert.doesNotMatch(r.stdout + read(d, 'docs/standards/ORIGIN.md'), /must rules|Rules arriving/);
  assert.equal(fs.existsSync(path.join(d, '.semgrep-baseline')), false);
});

// A must rule the project already follows whose text changed arrives like a new one; unchanged ones and non-must ones never do.
const SEC1W = SEC1.replace('No secret in the repository.', 'No secret or key in the repository.');
const OLD2 = '| SEC-12 | must | Inputs are checked. | reviewer | bad data |', OLD3 = '| SEC-13 | prefer | Short functions. | reviewer | unreadable code |';
function reworded() {
  const lib = fs.mkdtempSync(path.join(tmp(), 'lib-')); g(lib, 'init -q');
  put(lib, { ...V1, 'standards/general/security.md': TABLE([SEC1, OLD2, OLD3]) }); g(lib, 'add -A'); g(lib, 'commit -q -m v1'); g(lib, 'tag v1.0.0');
  const d = born(lib); publish(lib, { 'standards/general/security.md': TABLE([SEC1W, OLD2, OLD3.replace('Short', 'Small')]) }, 'v1.1.0'); return d;
}
test('AC1: a reworded must rule is shown as arriving, with its new text and marked reworded', () => {
  const d = reworded(); const show = run(['library', 'update'], d); assert.equal(show.status, 0, show.stderr);
  assert.match(show.stdout, /New or reworded must rules[^\n]*\n  - SEC-1 \(docs\/standards\/general\/security\.md\) reworded: No secret or key in the repository\./);
  const r = run(['library', 'update', '--apply', '--by', 'owner'], d, { env: WHO }); assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /New or reworded must rules: SEC-1\./);
  assert.match(read(d, 'docs/standards/ORIGIN.md'), /^- Rules arriving with `v1\.1\.0` on \d{4}-\d{2}-\d{2}: SEC-1;/m);
  assert.equal(g(d, 'status --porcelain').trim(), '');
});
test('AC2: a must rule whose text did not change and a reworded rule that is not must are not shown as arriving', () => {
  const d = reworded(); const show = run(['library', 'update'], d);
  assert.doesNotMatch(show.stdout, /  - SEC-12 \(/, 'unchanged must'); assert.doesNotMatch(show.stdout, /  - SEC-13 \(/, 'reworded prefer');
  const r = run(['library', 'update', '--apply', '--by', 'owner'], d, { env: WHO });
  assert.doesNotMatch(read(d, 'docs/standards/ORIGIN.md'), /Rules arriving[^\n]*SEC-1[23]/); assert.doesNotMatch(r.stdout, /SEC-1[23]/);
});

// AC1 of count-promoted-must-as-arriving: a prefer rule that becomes must with the same text arrives; one that stays prefer, or was already must, does not.
function promoted() {
  const lib = fs.mkdtempSync(path.join(tmp(), 'lib-')); g(lib, 'init -q');
  put(lib, { ...V1, 'standards/general/security.md': TABLE([SEC1, OLD2, OLD3]) }); g(lib, 'add -A'); g(lib, 'commit -q -m v1'); g(lib, 'tag v1.0.0');
  const d = born(lib); publish(lib, { 'standards/general/security.md': TABLE([SEC1, OLD2, OLD3.replace('| prefer |', '| must |')]) }, 'v1.1.0'); return d;
}
test('AC1: a prefer rule promoted to must with the same text is shown and recorded as arriving, marked promoted', () => {
  const d = promoted(); const show = run(['library', 'update'], d); assert.equal(show.status, 0, show.stderr);
  assert.match(show.stdout, /New or reworded must rules[^\n]*\n  - SEC-13 \(docs\/standards\/general\/security\.md\) promoted: Short functions\./);
  assert.doesNotMatch(show.stdout, /  - SEC-1 \(|  - SEC-12 \(/, 'rules that did not change');
  const r = run(['library', 'update', '--apply', '--by', 'owner'], d, { env: WHO }); assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /New or reworded must rules: SEC-13\./);
  assert.match(read(d, 'docs/standards/ORIGIN.md'), /^- Rules arriving with `v1\.1\.0` on \d{4}-\d{2}-\d{2}: SEC-13;/m);
  assert.equal(g(d, 'status --porcelain').trim(), '');
});
test('a prefer rule promoted to must with a program check is recorded as arriving but does not move the baseline', () => {
  const lib = fs.mkdtempSync(path.join(tmp(), 'lib-')); g(lib, 'init -q'); const PREFER = SEC9.replace('| must |', '| prefer |');
  put(lib, { ...V1, 'standards/general/security.md': TABLE([SEC1, PREFER]), 'templates/x/.semgrep/buddy.yml': 'rules: []\n' }); g(lib, 'add -A'); g(lib, 'commit -q -m v1'); g(lib, 'tag v1.0.0');
  const d = born(lib); publish(lib, { 'standards/general/security.md': TABLE([SEC1, SEC9]) }, 'v1.1.0');
  const r = run(['library', 'update', '--apply', '--by', 'owner'], d, { env: WHO }); assert.equal(r.status, 0, r.stderr);
  assert.match(read(d, 'docs/standards/ORIGIN.md'), /^- Rules arriving with `v1\.1\.0` on \d{4}-\d{2}-\d{2}: SEC-9;/m, 'recorded as arriving');
  assert.equal(fs.existsSync(path.join(d, '.semgrep-baseline')), false, 'the baseline stays where it is');
  assert.doesNotMatch(r.stdout, /Baseline:/);
});
test('a reworded must rule with a program check is recorded as arriving but leaves the baseline where the first move put it', () => {
  const lib = rulesLibrary(); const d = born(lib); publish(lib, NEXT, 'v1.1.0');
  assert.equal(run(['library', 'update', '--apply', '--by', 'owner'], d, { env: WHO }).status, 0);
  const first = read(d, '.semgrep-baseline');
  put(d, { 'src/after.js': 'eval(written_after_the_move);\n' }); g(d, 'add src/after.js'); g(d, 'commit -q -m "feat: code after the move"');
  publish(lib, { 'standards/general/security.md': TABLE([SEC1, SEC9.replace('code nobody wrote', 'code nobody reviewed'), '| SEC-10 | prefer | Short functions. | reviewer | unreadable code |', '| SEC-11 | must | Errors are logged. | reviewer | failures nobody sees |']) }, 'v1.2.0');
  const show = run(['library', 'update'], d); assert.match(show.stdout, /  - SEC-9 \([^)]*\) reworded: /);
  const r = run(['library', 'update', '--apply', '--by', 'owner'], d, { env: WHO }); assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /New or reworded must rules: SEC-9\./);
  assert.match(read(d, 'docs/standards/ORIGIN.md'), /^- Rules arriving with `v1\.2\.0` on \d{4}-\d{2}-\d{2}: SEC-9;/m, 'still recorded as arriving');
  assert.equal(read(d, '.semgrep-baseline'), first, 'the baseline did not move: the code written after the first move is not known debt');
  assert.doesNotMatch(r.stdout, /Baseline:/);
  assert.equal(g(d, 'status --porcelain').trim(), '');
});

const semgrep = spawnSync('semgrep', ['--version'], { encoding: 'utf8' }).status === 0;
test('AC4: with the baseline, Semgrep passes on the older code that breaks the new rule and fails on new code that breaks it', { skip: !semgrep && 'semgrep is not installed' }, () => {
  const lib = rulesLibrary(); const d = born(lib); publish(lib, NEXT, 'v1.1.0');
  assert.equal(run(['library', 'update', '--apply', '--by', 'owner'], d, { env: WHO }).status, 0);
  const scan = () => spawnSync('semgrep', ['scan', '--config', '.semgrep', '--error', '--metrics', 'off', '--disable-version-check', '--baseline-commit', read(d, '.semgrep-baseline').split('\n')[0], '.'], { cwd: d, encoding: 'utf8' });
  const old = scan(); assert.equal(old.status, 0, old.stdout + old.stderr);
  put(d, { 'src/new.js': 'eval(more);\n' }); g(d, 'add src/new.js');
  const fresh = scan(); assert.equal(fresh.status, 1, fresh.stdout + fresh.stderr); assert.match(fresh.stdout, /new\.js/); assert.doesNotMatch(fresh.stdout, /old\.js/);
});

test('AC4 (stop-delivering-a-change-whose-check-saw): behind the latest published Buddy says so in one line; up to date or without internet it is silent; asked once a day', () => {
  const d = tmp(); g(d, 'init', '-q'); let asked = 0; const newest = v => () => { asked++; if (v instanceof Error) throw v; return v; };
  const n = buddyNews(d, '0.8.1', '2026-12-19T10:00:00Z', newest('v0.9.0')); assert.deepEqual(n, { running: '0.8.1', latest: '0.9.0' });
  assert.equal(buddyNewsText(n), '\nYou run Buddy 0.8.1; the latest is 0.9.0: you are behind (update the Buddy plugin)');
  assert.deepEqual(buddyNews(d, '0.8.1', '2026-12-19T20:00:00Z', newest('v1.0.0')), n); assert.equal(asked, 1, 'not asked again the same day');
  assert.equal(buddyNews(d, '0.9.0', '2026-12-19T20:00:00Z', newest('v1.0.0')), null, 'the latest version: no line'); assert.equal(buddyNewsText(null), '');
  const e = tmp(); g(e, 'init', '-q'); assert.equal(buddyNews(e, '0.8.1', '2026-12-19T10:00:00Z', newest(new Error('offline'))), null, 'no internet: silent');
});

test('the panels\' button asks for a newer Buddy now, whatever the day\'s answer; a failed try says so and keeps what was known', () => {
  const d = tmp(); g(d, 'init', '-q'); const at = h => `2026-12-19T${h}:00:00Z`; const off = () => { throw new Error('offline'); };
  assert.deepEqual(buddyVersions(d, '0.9.0', at(10), () => 'v0.9.0'), { running: '0.9.0', latest: '0.9.0', newer: false, checked: at(10), failed: false });
  assert.equal(buddyVersions(d, '0.9.0', at(11), () => 'v0.9.1').newer, false, 'the day\'s answer');
  assert.deepEqual(buddyVersions(d, '0.9.0', at(12), () => 'v0.9.1', true), { running: '0.9.0', latest: '0.9.1', newer: true, checked: at(12), failed: false });
  assert.deepEqual(buddyVersions(d, '0.9.0', at(13), off, true), { running: '0.9.0', latest: '0.9.1', newer: true, checked: at(13), failed: true });
  assert.deepEqual(buddyNews(d, '0.9.0', at(14), off), { running: '0.9.0', latest: '0.9.1' }, 'the digest reads the same answer');
  const e = tmp(); g(e, 'init', '-q'); assert.deepEqual(buddyVersions(e, '0.9.0', at(10), off, true), { running: '0.9.0', latest: null, newer: false, checked: at(10), failed: true });
});

test('the library the project follows is told by name and version, with a newer one only when it is known', () => {
  const d = tmp(); assert.equal(libraryFollowed(d, null), null, 'no library');
  put(d, { 'docs/standards/ORIGIN.md': '# Origin\n\n- Library: `https://example.com/x/our-library.git`\n- Version requested: latest: `v1.0.0`\n' });
  assert.equal(libraryFollowed(d, null)?.version ?? null, readPin(d).version);
  put(d, { 'docs/standards/ORIGIN.md': '# Origin\n\n- Library: `https://example.com/x/our-library.git`\n- Version requested: `v1.0.0`\n' });
  assert.deepEqual(libraryFollowed(d, null), { name: 'our-library', version: 'v1.0.0', newer: null, checked: null, failed: false });
  assert.equal(libraryFollowed(d, { latest: 'v1.1.0' }).newer, 'v1.1.0'); assert.equal(libraryFollowed(d, { unreadable: 'credentials' }).newer, null);
});

test('a library that does not answer in time is told apart, and keeps what was known: asked again in an hour, not taken as nothing new for a day', async t => {
  const mute = net.createServer(); await new Promise(ok => mute.listen(0, '127.0.0.1', ok)); t.after(() => mute.close());   // a server that takes the call and never answers
  const lib = library(); const d = born(lib); publish(lib, V2, 'v1.1.0');
  const late = () => newestTag({ library: `git://127.0.0.1:${mute.address().port}/lib`, local: false }, 300);
  assert.throws(late, e => e.slow === true && unreadable(e.git) === null);
  const real = () => newestTag({ library: lib, local: true });
  assert.equal(libraryNews(d, '2026-11-26T10:00:00Z', late), null, 'nothing known yet: silent');
  assert.equal(libraryNews(d, '2026-11-26T10:30:00Z', real), null, 'within the hour: not asked again');
  assert.equal(libraryNews(d, '2026-11-26T11:30:00Z', real).latest, 'v1.1.0', 'after it: asked again, the same day');
  assert.equal(libraryNews(d, '2026-11-27T12:00:00Z', late).latest, 'v1.1.0', 'too slow the next day: what was known stays');
});

test('the panels\' button asks the library now, whatever the day\'s answer; a failed try says so and keeps what was known', () => {
  const lib = library(); const d = born(lib); const at = h => `2026-11-26T${h}:00:00Z`; const real = () => newestTag({ library: lib, local: true });
  const off = said => () => { throw Object.assign(new Error(said), { git: said }); };
  const seen = news => { const { newer, checked, failed } = libraryFollowed(d, news); return { newer, checked, failed }; };
  assert.equal(libraryNews(d, at(10), real), null); publish(lib, V2, 'v1.1.0');
  assert.equal(libraryNews(d, at(11), real), null, 'the day\'s answer');
  const n = libraryNews(d, at(12), real, true); assert.equal(n.latest, 'v1.1.0'); assert.ok(n.changes.length); assert.deepEqual(seen(n), { newer: 'v1.1.0', checked: at(12), failed: false });
  assert.deepEqual(libraryNews(d, at(13), real, true), n, 'asked again with the same version: the same changes');
  const o = libraryNews(d, at(14), off('could not resolve host'), true); assert.deepEqual(o, n); assert.deepEqual(seen(o), { newer: 'v1.1.0', checked: at(14), failed: true });
  assert.equal(seen(libraryNews(d, at(15), off('Authentication failed'), true)).failed, true);
});

test('board --check asks the library now; without it, the day\'s answer is kept', () => {
  const lib = library(); const d = born(lib); const now = new Date().toISOString().slice(0, 19) + 'Z';
  put(d, { '.buddy/buddy-check.json': JSON.stringify({ checked: now, latest: 'v0.0.1' }) });
  const follows = (...a) => { const r = run(['board', '--json', ...a], d, { env: { GIT_ALLOW_PROTOCOL: 'file' } }); assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout).follows; };   // no network: Buddy's own check fails at once
  assert.equal(follows().newer, null); publish(lib, V2, 'v1.1.0'); assert.equal(follows().newer, null);
  assert.equal(follows('--check').newer, 'v1.1.0');
});
