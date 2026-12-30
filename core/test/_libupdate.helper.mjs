import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { tmp, run, g, put, project } from './_init.helper.mjs';
import { underWay } from '../src/versioncheck.mjs';

// What the files of update-from-library share: local libraries with version tags in temporary folders only, never the network, never the user's own home.
// Each file runs in its own process, so what it has made once stays its own.
export const WHO = { GIT_AUTHOR_NAME: 'Owner', GIT_AUTHOR_EMAIL: 'o@o', GIT_COMMITTER_NAME: 'Owner', GIT_COMMITTER_EMAIL: 'o@o' };
export const V1 = {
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
export const V2 = {
  'standards/general/standards.md': '---\nlifecycle: evergreen\n---\n# General standards\nDocumentation is written in {{doc_language}}.\nRule A.\nRule B, new in 1.1.\n',
  'standards/x/quality-goals.md': '---\nlifecycle: evergreen\n---\n# Quality goals of x\nQG-1.\nQG-2.\n',
  'standards/x/rules.md': '# Stack rules\nTwo.\n', 'standards/x/prerequisites.md': '---\nlifecycle: birth\n---\n# Prerequisites of x\nNode 26.\n',
  'templates/x/README.md': '# BuddyApp v2\n',
  'normative/index.md': '---\ndocuments:\n  - id: SCS\n    title: Secure coding\n    version: v2.0\n    link: https://example.com/scs\n---\n# Normative documents\n',
  'prompts/review/SKILL.md': '---\nname: review\ndescription: Reviews before a test environment\nprofiles: [x]\n---\n# Review\nCheck one.\nCheck two.\n',
};
// A library, and a project born from it, cost dozens of programs started: each is made once in this file and then copied as a folder, so every test still
// has its own to change. A copy of a project names its own copy of the library, committed (one git call).
const made = new Map();                  // what has been made once: a folder nobody changes
const asMade = new Map();                // a library still as it was made (nothing published since): its kind
const copyOf = (kind, lib) => { fs.cpSync(made.get(kind), lib, { recursive: true }); asMade.set(lib, kind); return lib; };
const keep = (kind, dir) => { const t = fs.mkdtempSync(path.join(tmp(), 'kept-')); fs.cpSync(dir, t, { recursive: true }); made.set(kind, t); };
export function libraryOf(kind, files) {
  const lib = fs.mkdtempSync(path.join(tmp(), 'lib-'));
  if (made.has(kind)) return copyOf(kind, lib);
  g(lib, 'init -q'); put(lib, files); g(lib, 'add -A'); g(lib, 'commit -q -m v1'); g(lib, 'tag v1.0.0');
  keep(kind, lib); asMade.set(lib, kind); return lib;
}
export const library = () => libraryOf('plain', V1);
export const publish = (lib, files, tag) => { asMade.delete(lib); put(lib, files); g(lib, 'add -A'); g(lib, `commit -q -m ${tag}`); g(lib, `tag ${tag}`); };
const births = new Map();                // by kind of library and name of project: the library it was born from
export function born(lib, name = 'shop') {
  const d = project(name); const kind = asMade.has(lib) ? `${asMade.get(lib)}/${name}` : null;
  if (births.has(kind)) {
    const from = births.get(kind); fs.cpSync(made.get(kind), d, { recursive: true });
    const names = ['docs/standards/ORIGIN.md', ...fs.readdirSync(path.join(d, 'docs/decisions')).map(n => `docs/decisions/${n}`)];
    for (const f of names) { const t = fs.readFileSync(path.join(d, f), 'utf8'); if (t.includes(from)) fs.writeFileSync(path.join(d, f), t.replaceAll(from, lib)); }
    g(d, 'commit -q -a --amend --no-edit');
    return d;
  }
  const answers = path.join(tmp(), 'answers.json'); fs.writeFileSync(answers, JSON.stringify({ 'Q-LANG': 'Spanish' }));
  const r = run(['init', '--library', lib, '--version', 'v1.0.0', '--profile', 'x', '--host', 'none', '--answers', answers], d, { env: WHO }); assert.equal(r.status, 0, r.stderr + r.stdout);
  // an accepted change of the project, which an update never reopens
  put(d, { 'docs/buddy/backlog/2026-11-01-done/change.md': '---\nstatus: accepted\n---\n# done\n' }); g(d, 'add -A'); g(d, 'commit -q -m accepted');
  if (kind) { keep(kind, d); births.set(kind, lib); }
  return d;
}
export const read = (d, f) => fs.readFileSync(path.join(d, f), 'utf8');
// The board and the digest never wait for the library (keep-board-from-waiting): the check is a process of its own, so a first run starts it and, once it ended,
// the next one says what it found.
export const done = async d => { for (let i = 0; i < 1200 && underWay(d, 'library'); i++) await new Promise(r => setTimeout(r, 100)); assert.equal(underWay(d, 'library'), false); };
export const cli = (cmd, d) => { const r = run([cmd], d); assert.equal(r.status, 0, r.stderr); return r; };
export const checked = async (cmd, d) => { cli(cmd, d); await done(d); return cli(cmd, d); };
export const NOW = '2026-11-26T10:00:00Z', LATER = '2026-11-27T11:00:00Z';
// AC4 (R320): the rules a version brings. A rules table, the template's own Semgrep rules (which follow the library), and older code that
// breaks the rule the next version adds.
export const TABLE = rows => `---\nlifecycle: evergreen\n---\n# Security rules\n\n| Id | Zone | Rule | Checked by | Prevents |\n| :-- | :-- | :-- | :-- | :-- |\n${rows.join('\n')}\n`;
export const SEC1 = '| SEC-1 | must | No secret in the repository. | program: gitleaks; reviewer | leaked credentials |';
export const EVAL = 'rules:\n  - id: no-eval\n    languages: [javascript]\n    severity: ERROR\n    message: eval runs text as code (SEC-9)\n    pattern: eval($X)\n';
export const rulesLibrary = () => libraryOf('rules', { ...V1, 'standards/general/security.md': TABLE([SEC1]), 'templates/x/.semgrep/buddy.yml': 'rules: []\n', 'templates/x/src/old.js': 'eval(input);\n' });
export const SEC9 = "| SEC-9 | must | No `eval` of text: it's code nobody wrote. | program: Semgrep (.semgrep/); reviewer; fixes what exists | code injected through text |";
export const NEXT = { 'standards/general/security.md': TABLE([SEC1, SEC9, '| SEC-10 | prefer | Short functions. | reviewer | unreadable code |', '| SEC-11 | must | Errors are logged. | reviewer | failures nobody sees |']), 'templates/x/.semgrep/no-eval.yml': EVAL };
// A must rule the project already follows whose text changed arrives like a new one; unchanged ones and non-must ones never do.
export const SEC1W = SEC1.replace('No secret in the repository.', 'No secret or key in the repository.');
export const OLD2 = '| SEC-12 | must | Inputs are checked. | reviewer | bad data |', OLD3 = '| SEC-13 | prefer | Short functions. | reviewer | unreadable code |';
export function reworded() {
  const lib = libraryOf('three rules', { ...V1, 'standards/general/security.md': TABLE([SEC1, OLD2, OLD3]) });
  const d = born(lib); publish(lib, { 'standards/general/security.md': TABLE([SEC1W, OLD2, OLD3.replace('Short', 'Small')]) }, 'v1.1.0'); return d;
}
// AC1 of count-promoted-must-as-arriving: a prefer rule that becomes must with the same text arrives; one that stays prefer, or was already must, does not.
export function promoted() {
  const lib = libraryOf('three rules', { ...V1, 'standards/general/security.md': TABLE([SEC1, OLD2, OLD3]) });
  const d = born(lib); publish(lib, { 'standards/general/security.md': TABLE([SEC1, OLD2, OLD3.replace('| prefer |', '| must |')]) }, 'v1.1.0'); return d;
}
