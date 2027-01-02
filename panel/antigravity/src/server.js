import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as z from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { registerAppResource, registerAppTool, RESOURCE_MIME_TYPE } from '@modelcontextprotocol/ext-apps/server';
import { SCRIPT } from '../../claude/hooks/find.js';
import { lang } from '../../claude/hooks/words.js';
import { empty, fromBoard } from './view.js';

// Antigravity's panel (R251, R255, R257): an MCP App. This server holds one page (`ui://buddy/panel.html`, built into __PAGE__) and two tools: `buddy_board`
// (opens the panel beside the conversation and answers with the short view; the page calls it again every minute while shown, less often when answers are slow, and on its refresh button) and
// `buddy_open_board` (the page's button for the full board, hidden from the model). The finder and the words are Claude Code's panel's (panel/claude/hooks).
// Antigravity starts the server in its plugin folder and offers no workspace (its roots are not sent), so the project is, in this order: the folder the agent
// passes to `buddy_board` (remembered, in memory and in ${PLUGIN_DATA}/project.json so a restart keeps it); the first workspace root the client offers that
// holds docs/buddy (asked at each call, for a client that does offer them); BUDDY_PROJECT; the remembered project; the server's own folder. With none of
// them, the panel says so (`noRoot`) and offers to ask the agent to connect it. A folder inside a project counts as that project: the nearest folder holding
// docs/buddy going up, as the finder looks for it (R287), so a project inside another is itself.
const URI = 'ui://buddy/panel.html';
const MAX_PROJECTS = 20;
const PANEL_VERSION = (() => { try { return String(JSON.parse(fs.readFileSync(fileURLToPath(new URL('../plugin.json', import.meta.url)), 'utf8')).version ?? ''); } catch { return ''; } })();
let server;
let remembered = null;
let known = [];
const top = d => {
  if (typeof d !== 'string' || !path.isAbsolute(d)) return null;
  for (let x = path.resolve(d); ; x = path.dirname(x)) { if (fs.existsSync(path.join(x, 'docs', 'buddy'))) return x; if (path.dirname(x) === x) return null; }
};
const file = () => (process.env.PLUGIN_DATA ? path.join(process.env.PLUGIN_DATA, 'project.json') : '');
const mergeKnown = (...lists) => {
  const seen = new Set(), out = [];
  for (const list of lists) for (const p of list) {
    const r = top(p);
    if (r && !seen.has(r) && out.length < MAX_PROJECTS) { seen.add(r); out.push(r); }
  }
  return out;
};
const track = d => { const r = top(d); if (r) known = mergeKnown([r], known); };
function readState() {
  let raw = null;
  const f = file();
  if (f) { try { raw = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { raw = null; } }
  const diskProj = top(raw?.project);
  if (diskProj) remembered = diskProj;
  const diskList = Array.isArray(raw?.projects) ? raw.projects : [];
  known = mergeKnown(diskProj ? [diskProj] : [], diskList, known);
  const updatedAt = typeof raw?.updatedAt === 'number' && Number.isFinite(raw.updatedAt) ? raw.updatedAt : 0;
  return { project: diskProj ?? (remembered ? top(remembered) : null), projects: known, updatedAt };
}
function remember(d) {
  remembered = d;
  known = mergeKnown([d], known);
  const f = file();
  if (!f) return;
  let prev = null;
  try { prev = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { prev = null; }
  const merged = mergeKnown([d], prev?.project ? [prev.project] : [], Array.isArray(prev?.projects) ? prev.projects : [], known);
  const keepRich = merged.length > 1 || Array.isArray(prev?.projects) || typeof prev?.updatedAt === 'number';
  const payload = keepRich
    ? { project: d, projects: merged, ...(typeof prev?.updatedAt === 'number' ? { updatedAt: prev.updatedAt } : {}) }
    : { project: d };
  try { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(payload)); } catch { /* memory only */ }
}
async function where(given, followAfter) {
  const state = readState();
  if (given !== undefined) {
    const d = top(given);
    if (!d) return { refused: given, state };
    if (typeof followAfter === 'number' && state.updatedAt > followAfter && state.project) return { dir: state.project, state };
    if (followAfter === undefined) remember(d); else track(d);
    return { dir: d, state: readState() };
  }
  let roots = [];
  if (server.server.getClientCapabilities()?.roots) {
    try { roots = (await server.server.listRoots()).roots.map(r => fileURLToPath(r.uri)); } catch { roots = []; }
  }
  const root = roots.map(top).find(Boolean);
  if (root) { track(root); return { dir: root, state: readState() }; }
  if (process.env.BUDDY_PROJECT) { track(process.env.BUDDY_PROJECT); return { dir: process.env.BUDDY_PROJECT, state: readState() }; }
  if (state.project) return { dir: state.project, state };
  return { dir: process.cwd(), noRoot: roots.length === 0, state };
}
// `antigravity` tells the finder to prefer the Buddy installed in Antigravity, the one its conversation uses (R284).
const run = (mode, cwd) => spawnSync(process.execPath, ['-e', SCRIPT, mode, 'antigravity'], { cwd, encoding: 'utf8', timeout: mode === 'check' ? 180_000 : 60_000, maxBuffer: 1 << 28 });

async function snapshot(given, followAfter, check) {
  const { dir, noRoot, state } = await where(given, followAfter);
  const list = mergeKnown(top(dir) ? [top(dir)] : [], state.projects).map(p => ({ path: p, name: path.basename(p) }));
  const meta = { projects: list, stateUpdatedAt: state.updatedAt };
  const g = run('language', dir);
  const l = lang((g.stdout ?? '').trim());
  const r = run(check ? 'check' : 'json', dir);
  if (r.status === 3) return { ...empty({ code: noRoot ? 'noRoot' : 'noBuddy' }, l), ...meta };
  if (r.status === 4) return { ...empty({ code: 'noProgram' }, l), ...meta };
  // No answer: the page keeps what it showed of this project, so the answer names it; the program's own error text is not passed on.
  const failed = () => ({ ...empty({ code: 'noAnswer' }, l), project: top(dir) ?? dir, ...meta });
  if (r.status !== 0) return failed();
  try {
    const root = top(dir) ?? dir;
    const snap = fromBoard(JSON.parse(r.stdout), l, PANEL_VERSION);
    return { ...snap, project: root, projectName: snap.projectName || path.basename(root), ...meta };
  } catch { return failed(); }
}

function createServer() {
  server = new McpServer({ name: 'buddy-panel', version: PANEL_VERSION || '0.0.0' });
  registerAppResource(server, 'Buddy panel', URI, { mimeType: RESOURCE_MIME_TYPE }, async () => ({ contents: [{ uri: URI, mimeType: RESOURCE_MIME_TYPE, text: __PAGE__ }] }));
  registerAppTool(server, 'buddy_board', {
    title: 'Buddy',
    description: 'Shows what waits for the owner, what Buddy is building now, what comes next and the milestone in progress, in a panel beside the conversation. Pass `project`: the absolute folder of the project the user has open.',
    inputSchema: {
      project: z.string().optional().describe('The absolute folder of the project the user has open in Antigravity (the one holding docs/buddy). Always pass it.'),
      followAfter: z.number().optional().describe('Timestamp of the last hook update seen; when a newer project was activated after this time, follow it automatically.'),
      check: z.boolean().optional().describe("The page's own button: ask now whether there is a newer Buddy and a newer version of the project's library."),
    },
    annotations: { readOnlyHint: true },
    _meta: { ui: { resourceUri: URI }, 'com.google.antigravity/ui': { entrypoints: [{ type: 'aux_pane', title: 'Buddy' }] } },
  }, async ({ project, followAfter, check } = {}) => {
    if (project !== undefined && !top(project)) return { isError: true, content: [{ type: 'text', text: `${project} is not a Buddy project (an absolute folder holding docs/buddy, or one inside it): pass the folder of the project the user has open.` }] };
    return { content: [{ type: 'text', text: 'The Buddy panel is open beside the conversation.' }], structuredContent: await snapshot(project, followAfter, check) };
  });
  registerAppTool(server, 'buddy_open_board', {
    title: 'Open the full board',
    description: "Writes the board's full page to .buddy/board.html and opens it in the browser.",
    inputSchema: { project: z.string().optional().describe('The absolute folder of the project to open the full board for.') },
    _meta: { ui: { resourceUri: URI, visibility: ['app'] } },
  }, async ({ project } = {}) => {
    const dir = project !== undefined ? top(project) : (await where()).dir;
    if (!dir) return { isError: true, content: [{ type: 'text', text: `${project} is not a Buddy project.` }], structuredContent: { code: 3 } };
    const r = run('open', dir);
    return { content: [{ type: 'text', text: r.status === 0 ? 'opened' : 'not opened' }], structuredContent: { code: r.status ?? 1 } };
  });
  return server;
}

await createServer().connect(new StdioServerTransport());
