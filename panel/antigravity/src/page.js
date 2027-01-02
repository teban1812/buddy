import { App, applyDocumentTheme, applyHostStyleVariables } from '@modelcontextprotocol/ext-apps';
import { TEXT, GROUPS, shown, actOf, isLong, foldOf, waitsOf, alsoText, milestoneText, untriedText, idleText } from '../../claude/hooks/words.js';
import { ask } from './view.js';

// The panel's page: the short view of Claude Code's panel, drawn from what the `buddy_board` tool answers. While it is shown it refreshes every minute,
// less often when answers are slow, by calling that tool again; hidden, it does not ask, and shown again it asks at once. One call of the tool for the board runs at a time. Its
// buttons write a request into the conversation (app.sendMessage), open the full board, or refresh.
// It asks again every minute, and waits at least ten times what the last answer took, at most ten minutes.
const EVERY_MS = 60_000;
const AT_MOST_MS = 600_000;
const CONNECT = {
  en: { line: "I do not know which project is open yet.", button: 'Connect to this project', ask: "Open Buddy's panel for the project I have open: call the buddy_board tool with the folder of this project." },
  es: { line: 'Todavía no sé qué proyecto está abierto.', button: 'Conectar con este proyecto', ask: 'Abre el panel de Buddy para el proyecto que tengo abierto: llama a la herramienta buddy_board con la carpeta de este proyecto.' },
};
const NO_PROGRAM = {
  en: "I did not find Buddy's program: install his plugin (agy plugin install https://github.com/teban1812/buddy) or open Buddy's project.",
  es: 'No encontré el programa de Buddy: instala su plugin (agy plugin install https://github.com/teban1812/buddy) o abre el proyecto de Buddy.',
};
const app = new App({ name: 'buddy-panel', version: '0.5.4' });
const root = document.getElementById('root');
const status = document.getElementById('status');
const WORDS = { en: { updated: 'Updated', refreshing: 'Refreshing…', project: 'Project' }, es: { updated: 'Actualizado', refreshing: 'Actualizando…', project: 'Proyecto' } };
let fetched = null;
let snap = null;
let pinnedProject = null;
let pinnedAt = null;
let note = '';
// What waits stays unfolded, and its open changes open, as the owner left them until something new waits (words.js foldOf), as in Claude Code's panel.
// The rework and the check times start folded each time the panel opens.
let fold = null;
let numbersOpen = false;
// With no answer the panel keeps what it showed of this project, marked as not updated (`stale`); only one that never had an answer shows the failure.
let stale = false;
const take = s => {
  if (s.error?.code === 'noAnswer' && snap && snap.error?.code !== 'noAnswer' && (!s.project || s.project === snap.project)) { stale = true; return; }
  snap = s; stale = false; note = '';
  if (!s.error) { fetched = new Date(); fold = foldOf(fold, s.waits); }
};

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
// The thin line over each section but the first, which has the one under the project's name.
const over = node => { node.className = `${node.className ?? ''} sep`.trim(); return node; };
// One name and one figure: the name wraps and the figure stays on its right, whole.
const pair = (name, figure, tag = 'div', props = {}) => el(tag, { className: 'pair', ...props }, el('span', {}, name), figure ? el('span', { className: 'fig dim' }, figure) : '');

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
    } finally { running = null; schedule(); }
  })();
  return running;
}
// How long the next refresh waits: what the last answer took sets it.
let wait = EVERY_MS;
const took = began => { wait = Math.min(AT_MOST_MS, Math.max(EVERY_MS, 10 * (performance.now() - began))); };
function refresh(manual, check) {
  if (manual && snap) { say_(WORDS[snap.lang].refreshing); lastMsg = null; }   // the next drawing writes the status again, also a line already said
  return oneAtATime(check ? 'check' : manual ? 'refresh' : null, () => readBoard(manual, check));
}
async function readBoard(manual, check) {
  const sentProject = pinnedProject;
  const sentAt = pinnedAt;
  const began = performance.now();
  try {
    const args = sentProject ? (sentAt !== null ? { project: sentProject, followAfter: sentAt } : { project: sentProject }) : {};
    const r = await app.callServerTool({ name: 'buddy_board', arguments: check ? { ...args, check } : args }, check ? { timeout: 200_000 } : undefined);   // Buddy answers at once that he is looking; the longer limit is for an older Buddy, which waits (R375)
    if (r.structuredContent && sentProject === pinnedProject) {
      take(r.structuredContent);
      if (pinnedProject && snap.project && snap.project !== pinnedProject) { pinnedProject = null; pinnedAt = null; }
    }
  } catch { take({ lang: snap?.lang ?? 'en', error: { code: 'noAnswer' } }); }
  took(began);
  draw();
  if (manual && snap && !stale && !note && !snap.error) say_(clock(snap.lang));
}
async function pickProject(nextPath) {
  if (!nextPath || nextPath === snap?.project) return;
  pinnedProject = nextPath;
  pinnedAt = snap?.stateUpdatedAt ?? Date.now();
  await oneAtATime('pick', async () => {
    const began = performance.now();
    try {
      const r = await app.callServerTool({ name: 'buddy_board', arguments: { project: nextPath } });
      if (r.structuredContent && pinnedProject === nextPath) {
        take(r.structuredContent);
        if (typeof snap.stateUpdatedAt === 'number') pinnedAt = snap.stateUpdatedAt;
      }
    } catch { take({ lang: snap?.lang ?? 'en', error: { code: 'noAnswer' } }); }
    took(began);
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

const errText = (e, l) => (e.code === 'noRoot' ? CONNECT[l].line : e.code === 'noProgram' ? NO_PROGRAM[l] : TEXT[l][e.code]);
// The whole view is redrawn, so the focused control is found again by its key afterwards.
function draw() {
  const key = document.activeElement?.dataset?.key;
  paint();
  document.documentElement.lang = snap?.lang ?? 'en';
  // The line of an answer that did not come stands in the status line, which announces it, in place of the footer's time.
  const msg = snap?.error ? errText(snap.error, snap.lang) : stale ? `${clock(snap.lang)} · ${TEXT[snap.lang].stale}` : note;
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
  const button = (it, n, key = `ask:${it.ref ?? n}`) => {
    // a group's button names the group and not its count: the board's leaves out the changes it lists apart, and the heading already says how many
    const text = shown(it.text, l).replace(/: \d+ (?:changes wait for your|cambios esperan tu) .*$/, '');
    return el('button', { className: 'p', onclick: () => say(ask(it, l)), 'data-key': key, 'aria-label': `${w.act[actOf(it)]}: ${text.length > 120 ? `${text.slice(0, 119)}…` : text}` }, w.act[actOf(it)]);
  };
  // Each line with its button, as the board gives it.
  const line = (it, n, key) => el('div', { className: 'w' }, el('div', {}, shown(it.text, l)), button(it, n, key));
  const waits = snap.waits, long = isLong(waits), open = long && !!fold?.open, opened = fold?.opened ?? [];
  const toggle = id => { const was = fold ?? foldOf(null, waits); fold = { ...was, opened: was.opened.includes(id) ? was.opened.filter(x => x !== id) : [...was.opened, id] }; draw(); };
  // A change: its name and how many decisions it holds; open, its decisions and its buttons. With little waiting every change is open.
  const change = c => {
    const isOpen = !long || opened.includes(c.id);
    const figure = [c.decisions ? w.decisionsN(c.decisions) : '', c.unfinished ? w.unfinished : ''].filter(Boolean).join(' · ');
    return el('div', { className: 'change' },
      long ? pair(c.title, figure, 'button', { className: 'pair row', onclick: () => toggle(c.id), 'data-key': `open:${c.id}`, 'aria-expanded': String(isOpen) }) : pair(c.title, figure),
      isOpen ? el('div', { className: 'in' }, c.lines.map((it, i) => line(it, `${c.id}.${i}`))) : '');
  };
  const group = g => el('div', { className: 'group' },
    el('h3', { className: 'pair' }, el('span', {}, g.title ?? w.loose), el('span', { className: 'fig' }, w.changesN(g.n))),
    g.decisions ? el('div', { className: 'dim' }, w.inside(g.decisions)) : '',
    g.button ? button(g.button, 'outside') : '',
    !long || open ? g.changes.map(change) : '');
  const waiting = section(waits.changes ? w.headline(waits.changes) : w.waits,
    waits.things ? '' : dim(w.nothingWaits),
    // What stops the work and the questions go first, each with its button.
    waits.first.map((it, i) => line(it, `first.${i}`, it.kind === 'accept' ? `stop:${it.ref}` : undefined)),
    waits.groups.map(group),
    long && !open && waits.also.length ? el('div', { className: 'dim' }, alsoText(waits, l)) : '',
    !long || open ? waits.others.map((it, i) => line(it, `other.${i}`)) : '',
    long && (waits.groups.length || waits.others.length) ? el('button', { onclick: () => { fold = { ...(fold ?? foldOf(null, waits)), open: !open }; draw(); }, 'data-key': 'fold', 'aria-expanded': String(open) }, open ? w.fold : w.unfold) : '');
  const idle = !snap.current.length && !snap.next && !snap.discovery;
  const now = idle ? [over(el('p', { className: 'dim' }, idleText(snap.untried, l)))] : [
    over(section(w.now, snap.current.length ? snap.current.map(c => what(c, l)) : dim(snap.discovery ? w.discovering(snap.discovery) : w.idle))),
    section(w.next, snap.next ? what(snap.next, l) : dim(w.queue)),
    snap.untried ? el('p', { className: 'dim' }, untriedText(snap.untried, l)) : ''];
  const figures = (title, rows) => (rows.length ? el('div', {}, el('h3', {}, title), el('ul', {}, rows.map(([name, figure]) => pair(name, figure, 'li')))) : '');
  const numbers = snap.numbers ? el('section', { className: 'sep' },
    el('button', { onclick: () => { numbersOpen = !numbersOpen; draw(); }, 'data-key': 'numbers', 'aria-expanded': String(numbersOpen) }, numbersOpen ? w.numbersHide : w.numbers),
    numbersOpen ? [figures(w.rework, snap.numbers.rework), figures(w.checks, snap.numbers.checks)] : '') : '';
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
  root.replaceChildren(...[
    header(),
    waiting,
    snap.milestone ? over(section(`${w.milestone}: ${snap.milestone.title}`, mbar(snap.milestone.groups), el('div', {}, milestoneText(snap.milestone.stages, l)))) : '',
    ...now,
    numbers,
    note ? el('p', {}, note) : '',
    el('footer', { className: 'sep' }, refreshBtn, el('button', { onclick: openBoard, 'data-key': 'page' }, w.page), stale ? '' : dim(clock(l))),
    snap.library ? el('div', { className: 'ver' }, snap.library) : '',
    snap.version ? el('div', { className: 'ver' }, snap.version) : '',
    snap.panel ? el('div', { className: 'ver' }, snap.panel, snap.version ? el('button', { onclick: () => refresh(true, true), 'data-key': 'check' }, w.check) : '') : snap.version ? el('div', { className: 'ver' }, el('button', { onclick: () => refresh(true, true), 'data-key': 'check' }, w.check)) : ''].filter(x => x !== ''));
}

const theme = ctx => { if (ctx?.theme) applyDocumentTheme(ctx.theme); if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables); };
app.onhostcontextchanged = theme;
app.ontoolresult = r => { if (r.structuredContent) { take(r.structuredContent); pinnedProject = null; pinnedAt = null; draw(); } };
draw();
app.connect().then(() => { theme(app.getHostContext()); return refresh(); }, e => { note = String(e.message ?? e); draw(); });
// A host that does not say whether the page is hidden (`document.hidden` undefined) gets the refresh too. The wait is counted from the last answer.
let timer;
function schedule() {
  clearTimeout(timer);
  timer = setTimeout(() => { if (document.hidden) schedule(); else refresh(); }, wait);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { schedule(); refresh(); } });
schedule();
