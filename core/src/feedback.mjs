// buddy feedback (R100): one line about what got in the way, written to the field log of Buddy's factory (the repository
// where Buddy is built), never into the project where it happened (R85). From any computer it is instead a report kept in a file and a form
// filled in that the person reviews and sends (report-from-any-computer): Buddy sends nothing and keeps no credentials.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { configFile, readConfig, updateConfig } from './config.mjs';
import { spawnSync } from './proc.mjs';
import { ensureBuddyDir } from './gitdir.mjs';
import { DEFAULT_LIBRARY, fetchLibrary, publicUrl, readProfiles } from './init.mjs';
import { BUDDY_REPO } from './libupdate.mjs';

export { configFile, BUDDY_REPO };
export const LOG = path.join('docs', 'field-log.md');

// The factory: BUDDY_FACTORY wins, then the per-user config. Returns { path, from } or null.
export function factoryPath(env = process.env) {
  if (env.BUDDY_FACTORY) return { path: path.resolve(env.BUDDY_FACTORY), from: 'the BUDDY_FACTORY variable' };
  const c = readConfig(); return c.factory ? { path: c.factory, from: configFile() } : null;
}

export function setFactory(dir) {
  const abs = path.resolve(dir);
  if (!fs.existsSync(abs) || !fs.statSync(abs).isDirectory()) throw new Error(`${abs} does not exist or is not a folder`);
  updateConfig(c => { c.factory = abs; });
  return abs;
}

// The root of the current git repository, or null outside git.
export function projectRoot(cwd = process.cwd()) {
  const r = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd, encoding: 'utf8' });
  return r.status === 0 ? path.resolve(r.stdout.trim()) : null;
}
// The project: the folder name of its root, or of the current folder outside git.
export const projectName = (cwd = process.cwd()) => path.basename(projectRoot(cwd) ?? path.resolve(cwd));

export function buddyVersion(manifest) {
  try { return JSON.parse(fs.readFileSync(manifest, 'utf8')).version || 'unknown'; } catch { return 'unknown'; }
}

const HEADER = ['# Field log', '',
  'What real projects taught Buddy, one line each, written by `buddy feedback` from the project where it happened. The owner decides here what becomes a change, weighing it against Buddy\'s purpose.', '',
  '| Date | Project | Buddy | What happened |', '| :-- | :-- | :-- | :-- |', ''].join('\n');
const cell = s => String(s).replace(/\s+/g, ' ').trim().replace(/\|/g, '\\|');

export function appendFeedback(factory, { text, project, version, date = new Date().toISOString().slice(0, 10) }) {
  const words = cell(text ?? ''); if (!words) throw new Error('the feedback is empty: say what happened, buddy feedback "<text>"');
  if (!fs.existsSync(factory) || !fs.statSync(factory).isDirectory()) throw new Error(`Buddy's factory ${factory} does not exist or is not a folder; set it again with: buddy feedback --factory <path>`);
  const file = path.join(factory, LOG);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  let body = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : HEADER;
  if (body && !body.endsWith('\n')) body += '\n';
  const line = `| ${date} | ${cell(project)} | ${cell(version)} | ${words} |`;
  fs.writeFileSync(file, body + line + '\n');
  return { file, line };
}

// The report, with the headings of the issue template of Buddy's public repository. It never carries the project's name or path: its page may be public.
export function reportText({ doing, happened, expected, version, library }) {
  const parts = [['What you were doing', doing], ['What happened', happened], ['What you expected', expected], ["Buddy's version", version], ['The library', library]];
  return parts.map(([h, v]) => `**${h}**\n${String(v ?? '').trim() || '(not said)'}\n`).join('\n');
}

// The library as a report names it. To Buddy (a public page) an organisation's own library is never named, only its version; to the library, its name.
export function librarySaid(pin, name = null) {
  if (!pin) return 'none';
  const version = pin.version ? `version ${pin.version}` : pin.commit ? `commit ${pin.commit.slice(0, 7)}` : 'no version';
  return `${name ?? (pin.library === DEFAULT_LIBRARY.url ? "Buddy's default library" : "the organisation's own library")}, ${version}`;
}

// Where the library the project follows says its reports go ("reports" in its library.json): read as the library is now (a folder directly, an address
// at its default branch), because the version the project is pinned to may be older than the key. { name, address, reports, why (it could not be read), wrong (what "reports" says is no destination) }.
export function libraryReports(pin) {
  const address = publicUrl(pin.library); const name = path.basename(pin.library.replace(/[\\/]+$/, '')).replace(/\.git$/, '');
  let fetched = null;
  try {
    if (pin.local && !fs.existsSync(pin.library)) throw new Error(`the library folder ${pin.library} does not exist`);
    if (!pin.local) fetched = fetchLibrary({ source: pin.library, shown: address, local: false, version: null });
    const about = readProfiles(fetched?.dir ?? pin.library, address);
    return { name: about.name ?? name, address, reports: about.reports ?? null, why: null, wrong: about.reportsWrong ?? null };
  } catch (e) { return { name, address, reports: null, why: e.message }; }
  finally { fetched?.cleanup(); }
}

// A report kept in .buddy/reports/ of the project (never in git), or in the user's ~/.buddy/reports outside one. Never writes over another.
export function writeReport(text, { cwd = process.cwd(), now = new Date() } = {}) {
  const root = projectRoot(cwd);
  const dir = root ? ensureBuddyDir(root, 'reports') : path.join(os.homedir(), '.buddy', 'reports');
  fs.mkdirSync(dir, { recursive: true });
  const stamp = now.toISOString().slice(0, 19).replace(/:/g, '-');
  for (let n = 1; ; n++) {
    const file = path.join(dir, `${stamp}${n > 1 ? `-${n}` : ''}.md`);
    try { fs.writeFileSync(file, text, { flag: 'wx' }); return file; } catch (e) { if (e.code !== 'EEXIST') throw e; }
  }
}

// The page to open for a destination, filled in when it can be: { kind: 'github' | 'azure' | 'page' (opened as it is) | 'contact' (no page), at, cut }.
export const LINK_MAX = 6000;   // longer links are refused by GitHub or cut on the way to the browser
const CUT = '\n\n(cut here: the rest is in the report file)';
export function reportLink(destination, title, body) {
  const s = destination.trim();
  if (!/^https:\/\//i.test(s)) return { kind: 'contact', at: s.replace(/^mailto:/i, ''), cut: false };
  const u = new URL(s); u.hash = ''; u.username = ''; u.password = '';
  const repo = u.hostname === 'github.com' && /^\/([^/]+)\/([^/]+?)(?:\.git)?(?:\/issues(?:\/new)?)?\/?$/.exec(u.pathname);
  const azure = (u.hostname === 'dev.azure.com' || u.hostname.endsWith('.visualstudio.com')) && /\/_workitems\/create\/[^/]+\/?$/i.test(u.pathname);
  if (!repo && !azure) return { kind: 'page', at: u.href, cut: false };
  const base = repo ? `https://github.com/${repo[1]}/${repo[2]}/issues/new` : u.origin + u.pathname;
  // Azure DevOps reads the description as HTML.
  const html = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/^\*\*(.+)\*\*$/gm, '<b>$1</b>').replace(/\r?\n/g, '<br>');
  const [t, b] = repo ? ['title', 'body'] : ['[System.Title]', '[System.Description]'];
  const link = text => `${base}${u.search ? `${u.search}&` : '?'}${t}=${encodeURIComponent(title)}&${b}=${encodeURIComponent(repo ? text : html(text))}`;
  const found = { kind: repo ? 'github' : 'azure', at: link(body), cut: false };
  if (found.at.length <= LINK_MAX) return found;
  const chars = Array.from(body); let low = 0, high = chars.length;
  while (low < high) { const mid = Math.ceil((low + high) / 2); if (link(chars.slice(0, mid).join('') + CUT).length <= LINK_MAX) low = mid; else high = mid - 1; }
  return { ...found, at: link(chars.slice(0, low).join('') + CUT), cut: true };
}

export const reportTitle = happened => { const c = Array.from(String(happened).replace(/\s+/g, ' ').trim()); return `Feedback: ${c.length > 80 ? `${c.slice(0, 77).join('')}...` : c.join('')}`; };

// Opens a link in the person's browser without a shell, so no character of it is read as a command; false when it could not.
export function openLink(url, { platform = process.platform, run = spawnSync, env = process.env } = {}) {
  if (env.BUDDY_BROWSER === 'none') return false;
  const [cmd, args] = platform === 'win32' ? ['rundll32', ['url.dll,FileProtocolHandler', url]] : platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  const r = run(cmd, args, { stdio: 'ignore', timeout: 15000 });
  return !r.error && r.status === 0;
}
