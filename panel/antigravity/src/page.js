import { App, applyDocumentTheme, applyHostStyleVariables } from '@modelcontextprotocol/ext-apps';
import { TEXT, GROUPS, shown, actOf, isLong, heldOf, byKind, foldOf, summaryOf, headOf } from '../../claude/hooks/words.js';
import { ask } from './view.js';

// The panel's page: the short view of Claude Code's panel, drawn from what the `buddy_board` tool answers. While it is shown it refreshes every 30 seconds
// by calling that tool again; hidden, it does not ask, and shown again it asks at once. One call of the tool for the board runs at a time. Its
// buttons write a request into the conversation (app.sendMessage), open the full board, or refresh.
const EVERY_MS = 30_000;
const CONNECT = {
  en: { line: "I do not know which project is open yet.", button: 'Connect to this project', ask: "Open Buddy's panel for the project I have open: call the buddy_board tool with the folder of this project." },
  es: { line: 'Todavía no sé qué proyecto está abierto.', button: 'Conectar con este proyecto', ask: 'Abre el panel de Buddy para el proyecto que tengo abierto: llama a la herramienta buddy_board con la carpeta de este proyecto.' },
};
const NO_PROGRAM = {
  en: "I did not find Buddy's program: install his plugin (agy plugin install <path to Buddy's repository>/core) or open Buddy's project.",
  es: 'No encontré el programa de Buddy: instala su plugin (agy plugin install <ruta del repositorio de Buddy>/core) o abre el proyecto de Buddy.',
};
const app = new App({ name: 'buddy-panel', version: '0.4.4' });
const root = document.getElementById('root');
const status = document.getElementById('status');
const WORDS = { en: { updated: 'Updated', refreshing: 'Refreshing…', project: 'Project' }, es: { updated: 'Actualizado', refreshing: 'Actualizando…', project: 'Proyecto' } };
let fetched = null;
let snap = null;
let pinnedProject = null;
let pinnedAt = null;
let note = '';
// A long list of what waits stays folded or unfolded as the owner left it until something new waits (words.js foldOf), as in Claude Code's panel.
let fold = null;
const take = s => { snap = s; if (!s.error) fold = foldOf(fold, s.waiting); };

const el = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) (k.includes('-') ? e.setAttribute(k, v) : (e[k] = v));
  for (const k of kids.flat()) if (k !== null && k !== '') e.append(k);
  return e;
};
const dim = t => el('span', { className: 'dim' }, t);
const sbar = (d, t) => {
  const pct = t > 0 ? Math.min(100, Math.max(0, Math.round((100 * d) / t))) : 0;
  return el('div', { className: 'sbar', 'aria-hidden': 'true' }, pct > 0 ? el('span', { className: 's-done', style: `width:${pct}%` }) : '');
};
// The open milestone's bar (R285): the board page's segmented bar, each group as wide as its count, in the page's order and colours; the counts are written beside it.
const mbar = g => el('div', { className: 'mbar', 'aria-hidden': 'true' }, GROUPS.filter(k => g[k]).map(k => el('span', { className: `s-${k}`, style: `flex:${g[k]}` })));
const flat = (ws, depth = 0) => ws.flatMap(w => [{ w, depth }, ...flat(w.under ?? [], depth + 1)]);
const clock = l => (fetched ? `${WORDS[l].updated} ${fetched.toLocaleTimeString(TEXT[l].time, { hour: '2-digit', minute: '2-digit' })}` : '');
let lastMsg = '';
const say_ = text => { status.textContent = text; };

const what = (it, l) => {
  const w = TEXT[l];
  const tasks = it.total > 0 ? w.tasks(it.done, it.total) : '';
  return el('div', { className: 'w' },
    it.of ? el('div', {}, dim(w.piece(it.of.n, it.of.total)), `«${it.of.title}»`) : el('div', {}, dim(it.label ? w.milestone : w.change)),
    el('div', {}, it.title, it.status ? dim(` (${w.status[it.status] ?? it.status})`) : ''),
    tasks ? el('div', { className: 'step-row' }, sbar(it.done, it.total), el('span', {}, tasks)) : '');
};
const section = (title, ...kids) => el('section', {}, el('h2', {}, title), ...kids);

async function say(text) {
  try { await app.sendMessage({ role: 'user', content: [{ type: 'text', text }] }); } catch (e) { note = String(e.message ?? e); draw(); }
}
// One query of the board at a time, whoever asks. What is pressed while one runs is kept, one of each kind, and asked when it ends; a tick is not.
let running = null;
const kept = new Map();
function oneAtATime(kind, query) {
  if (running) { if (kind) kept.set(kind, query); return running; }
  running = (async () => {
    try {
      await query();
      while (kept.size) { const [k, next] = kept.entries().next().value; kept.delete(k); await next(); }
    } finally { running = null; }
  })();
  return running;
}
function refresh(manual, check) {
  if (manual && snap) say_(WORDS[snap.lang].refreshing);
  return oneAtATime(check ? 'check' : manual ? 'refresh' : null, () => readBoard(manual, check));
}
async function readBoard(manual, check) {
  const sentProject = pinnedProject;
  const sentAt = pinnedAt;
  try {
    const args = sentProject ? (sentAt !== null ? { project: sentProject, followAfter: sentAt } : { project: sentProject }) : {};
    const r = await app.callServerTool({ name: 'buddy_board', arguments: check ? { ...args, check } : args }, check ? { timeout: 200_000 } : undefined);   // Buddy answers at once that he is looking; the longer limit is for an older Buddy, which waits (R375)
    if (r.structuredContent && sentProject === pinnedProject) {
      take(r.structuredContent);
      if (pinnedProject && snap.project && snap.project !== pinnedProject) { pinnedProject = null; pinnedAt = null; }
      fetched = new Date(); note = '';
    }
  } catch (e) { note = String(e.message ?? e); }
  draw();
  if (manual && snap && !note && !snap.error) say_(clock(snap.lang));
}
async function pickProject(nextPath) {
  if (!nextPath || nextPath === snap?.project) return;
  pinnedProject = nextPath;
  pinnedAt = snap?.stateUpdatedAt ?? Date.now();
  await oneAtATime('pick', async () => {
    try {
      const r = await app.callServerTool({ name: 'buddy_board', arguments: { project: nextPath } });
      if (r.structuredContent && pinnedProject === nextPath) {
        take(r.structuredContent);
        if (typeof snap.stateUpdatedAt === 'number') pinnedAt = snap.stateUpdatedAt;
        fetched = new Date(); note = '';
      }
    } catch (e) { note = String(e.message ?? e); }
    draw();
  });
}
async function openBoard() {
  const w = TEXT[snap?.lang ?? 'en'];
  try {
    const target = snap?.project ?? pinnedProject;
    const args = target ? { project: target } : {};
    const r = await app.callServerTool({ name: 'buddy_open_board', arguments: args });
    const code = r.structuredContent?.code ?? 1;
    note = code === 0 ? '' : code === 3 ? w.noBuddy : w.noPage;
  } catch { note = w.noPage; }
  draw();
}

const errText = (e, l) => (e.code === 'noAnswer' ? TEXT[l].noAnswer(e.detail ?? '') : e.code === 'noRoot' ? CONNECT[l].line : e.code === 'noProgram' ? NO_PROGRAM[l] : TEXT[l][e.code]);
// The whole view is redrawn, so the focused control is found again by its key afterwards.
function draw() {
  const key = document.activeElement?.dataset?.key;
  paint();
  document.documentElement.lang = snap?.lang ?? 'en';
  const msg = snap?.error ? errText(snap.error, snap.lang) : note;
  if (msg !== lastMsg) { lastMsg = msg; say_(msg); }
  if (key) root.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus();
}
function paint() {
  if (!snap) return root.replaceChildren(el('p', { className: 'dim' }, TEXT.en.reading));
  const l = snap.lang, w = TEXT[l];
  const refreshBtn = el('button', { onclick: () => refresh(true), 'data-key': 'refresh' }, w.refresh);
  if (snap.error) {
    if (snap.error.code === 'noRoot') return root.replaceChildren(el('p', {}, CONNECT[l].line), el('footer', {}, el('button', { className: 'p', onclick: () => say(CONNECT[l].ask), 'data-key': 'connect' }, CONNECT[l].button), refreshBtn));
    return root.replaceChildren(el('p', {}, errText(snap.error, l)), refreshBtn);
  }
  // Keyed by the change (its ref), not its place, so focus stays on the same thing across a redraw.
  const button = (it, n) => {
    const text = shown(it.text, l);
    return el('button', { className: 'p', onclick: () => say(ask(it, l)), 'data-key': `ask:${it.ref ?? n}`, 'aria-label': `${w.act[actOf(it)]}: ${text.length > 120 ? `${text.slice(0, 119)}…` : text}` }, w.act[actOf(it)]);
  };
  const rows = (ws, tag = '') => flat(ws).map(({ w: it, depth }, i) =>
    el('div', { className: 'w', style: `padding-left:${16 * depth}px` }, el('div', {}, shown(it.text, l)), button(it, `${tag}${depth}.${i}`)));
  // More than three things (each change of a milestone's group counted): one line of how many and which kind, the review of each milestone's group, and a button
  // that unfolds them grouped by kind.
  const long = isLong(snap.waiting), open = long && !!fold?.open;
  const waits = !long ? rows(snap.waiting) : [
    el('div', { className: 'w' }, el('div', {}, summaryOf(snap.waiting, l)),
      ...(open ? [] : heldOf(snap.waiting).map((it, i) => el('div', {}, button(it, `h${i}`)))),
      el('button', { onclick: () => { fold = { ...foldOf(null, snap.waiting), open: !open }; draw(); }, 'data-key': 'fold', 'aria-expanded': String(open) }, open ? w.fold : w.unfold)),
    ...(open ? byKind(snap.waiting).map(g => el('div', { className: 'kind' }, el('h3', {}, headOf(g, l)), rows(g.lines, g.kind))) : [])];
  const header = () => {
    const list = Array.isArray(snap.projects) ? snap.projects : [];
    if (list.length > 1) {
      const counts = {};
      for (const p of list) counts[p.name] = (counts[p.name] ?? 0) + 1;
      const label = p => {
        if (counts[p.name] <= 1) return p.name;
        const parts = p.path.split(/[\\/]/).filter(Boolean);
        return parts.length > 1 ? `${p.name} (${parts[parts.length - 2]})` : p.name;
      };
      return el('header', { className: 'proj' },
        el('select', { className: 'proj-select', 'aria-label': WORDS[l].project, 'data-key': 'project-select', onchange: e => pickProject(e.target.value) },
          list.map(p => el('option', { value: p.path, selected: p.path === snap.project, title: p.path }, label(p)))));
    }
    return snap.projectName ? el('header', { className: 'proj' }, snap.projectName) : '';
  };
  root.replaceChildren(
    header(),
    snap.milestone ? section(`${w.milestone}: ${snap.milestone.title}`, mbar(snap.milestone.groups), el('div', {}, w.progress(snap.milestone.stages)), snap.milestone.rework ? el('div', { className: 'dim' }, snap.milestone.rework) : '', snap.milestone.checks ? el('div', { className: 'dim' }, snap.milestone.checks) : '', (snap.milestone.changeChecks ?? []).map(t => el('div', { className: 'dim', style: 'padding-left:16px' }, t))) : '',
    section(w.waits, waits.length ? waits : dim(w.nothingWaits), snap.untried ? el('div', { className: 'dim' }, snap.untried) : ''),
    section(w.now, snap.current.length ? snap.current.map(c => what(c, l)) : dim(snap.discovery ? w.discovering(snap.discovery) : w.idle)),
    section(w.next, snap.next ? what(snap.next, l) : dim(w.queue)),
    note ? el('p', {}, note) : '',
    el('footer', {}, refreshBtn, el('button', { onclick: openBoard, 'data-key': 'page' }, w.page), dim(clock(l))),
    snap.library ? el('div', { className: 'ver' }, snap.library) : '',
    snap.version ? el('div', { className: 'ver' }, snap.version, el('button', { onclick: () => refresh(true, true), 'data-key': 'check' }, w.check)) : '');
}

const theme = ctx => { if (ctx?.theme) applyDocumentTheme(ctx.theme); if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables); };
app.onhostcontextchanged = theme;
app.ontoolresult = r => { if (r.structuredContent) { take(r.structuredContent); pinnedProject = null; pinnedAt = null; fetched = new Date(); note = ''; draw(); } };
draw();
app.connect().then(() => { theme(app.getHostContext()); return refresh(); }, e => { note = String(e.message ?? e); draw(); });
// A host that does not say whether the page is hidden (`document.hidden` undefined) gets the refresh every 30 seconds, as before.
let timer;
const every = () => { clearInterval(timer); timer = setInterval(() => { if (!document.hidden) refresh(); }, EVERY_MS); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) { every(); refresh(); } });
every();
