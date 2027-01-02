import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { waitsOf, isLong, foldOf, alsoText, milestoneText, idleText, numbersOf, shown, TEXT } from '../../panel/claude/hooks/words.js';
import { proposedPrioritiesText, proposedDependenciesText, orderWarningsText, requestOrder } from '../src/requests.mjs';
import { stepWaitingText } from '../src/context.mjs';
import { ask, fromBoard } from '../../panel/antigravity/src/view.js';
import * as words from '../../panel/claude/hooks/words.js';
import { BUSY } from './_panelboard.helper.mjs';

// The order of the panel and what it folds (order-panel-by-what-waits): the reading both panels share, and Antigravity's page itself, run with its host, its
// document and its timer stood in for. Claude Code's panel is tested in panel/claude/tests (`claude plugin test panel/claude`).
const PAGE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'panel', 'antigravity', 'src', 'page.js');
const q = (blocking, ref = 'q1') => ({ kind: 'answer', ...(blocking ? { stops: true } : {}), text: `answer${blocking ? ' (it stops the work)' : ''}: Which database? [${ref}]`, ref, since: null });

test('AC2: what waits is counted in changes, each decision inside its change, never beside it', () => {
  const w = waitsOf(BUSY);
  assert.equal(w.changes, 12); assert.equal(TEXT.en.headline(w.changes), '12 changes wait for you'); assert.equal(TEXT.es.headline(1), '1 cambio espera por ti');
  assert.deepEqual(w.groups.map(g => [g.id, g.title, g.n, g.decisions]), [['everyday', 'Everyday use', 8, 14], [null, null, 4, 1]]);
  assert.deepEqual(w.others.map(x => x.kind), ['request', 'assumed'], 'no decision is a line beside the changes');
  assert.equal(w.things, 14, 'twelve changes and two lines of no change: never 12 and 15 added');
});

test('AC2, A4: a change with a decision to take counts as waiting even when it is not finished, and says so; a piece counts as its change', () => {
  const b = { slices: [{ id: 'c', title: 'Reports', change: null, status: 'building', milestone: null }, { id: 'p', title: 'First piece', change: 'c', status: 'delivered' }],
    waiting: [{ kind: 'accept', text: 'decide: One currency (a costly decision nobody specified, in Reports [c], its piece p; it stays, or it changes: buddy slice accept-card c)', ref: 'p#1', since: null }] };
  const [g] = waitsOf(b).groups;
  assert.deepEqual([g.n, g.changes[0].title, g.changes[0].unfinished, g.changes[0].decisions], [1, 'Reports', true, 1]);
});

test('AC3: what belongs to no change is said by its name and its number, never as «to look at»; a question and what stops the work go first', () => {
  const b = { waiting: [{ kind: 'step', stops: true, text: 'stops the work: s1.md, the record of the step s1, waits for your approval', ref: 's1.md', since: null },
    { kind: 'merge', text: 'merge branch a into main: 1 slice accepted', ref: 'a', since: null }, { kind: 'request', text: '8 of what you asked for have no destination yet: A [RQ1]', ref: null, since: null },
    { kind: 'assumed', text: '2 assumed default(s) not confirmed', ref: null, since: null }, q(false, 'q2'), q(true)] };
  const w = waitsOf(b);
  assert.deepEqual(w.first.map(x => x.ref), ['s1.md', 'q1', 'q2'], 'what stops the work first, then the other questions');
  assert.equal(alsoText(w, 'en'), 'Also: 1 branch to merge · 8 requests without a destination · 2 assumptions not confirmed', 'the questions are already first, whole');
  const said = t => shown(t, 'es');
  assert.equal(said('2 assumed default(s) not confirmed'), '2 suposiciones sin confirmar'); assert.equal(said('1 assumed default(s) not confirmed'), '1 suposición sin confirmar');
  assert.equal(said(proposedPrioritiesText(3)), '3 prioridades que propuso Buddy esperan tu confirmación'); assert.equal(said(proposedDependenciesText(1)), '1 dependencia que propuso Buddy espera tu confirmación');
  // every line that stays in view, as the board composes it
  const step = { record: 's1.md', step: 's1', missing: false, waiting: [], approval: 'none' };
  assert.equal(said(`stops the work: ${stepWaitingText(step)}`), 'detiene el trabajo: s1.md, el registro del paso s1, espera tu aprobación');
  assert.equal(said(`stops the work: ${stepWaitingText({ ...step, missing: true })}`), 'detiene el trabajo: falta el registro s1.md del paso s1');
  assert.equal(said(`stops the work: ${stepWaitingText({ ...step, approval: 'stale', approvedAt: '2027-01-01' })}`), 'detiene el trabajo: s1.md, el registro del paso s1, cambió después de que lo aprobaste (2027-01-01)');
  assert.equal(said(`stops the work: ${stepWaitingText({ ...step, waiting: [{ line: 4, text: 'Uno: a' }, { line: 9, text: 'Dos: b' }] })}`), 'detiene el trabajo: 2 líneas de s1.md, el registro del paso s1, esperan tu confirmación: línea 4 (Uno), línea 9 (Dos)');
  assert.equal(said('answer: ¿Cuál? [Q1] (for Pagos [pagos]); meanwhile the work goes on with Efectivo'), 'responde: ¿Cuál? [Q1] (para Pagos [pagos]); mientras tanto, el trabajo sigue con: Efectivo');
  assert.equal(said('answer: ¿Cuál? [Q1]; meanwhile the work goes on with the default'), 'responde: ¿Cuál? [Q1]; mientras tanto, el trabajo sigue con lo que se asumió');
  assert.equal(said('answer (it stops the work): ¿Cuál? [Q1] (for Pagos [pagos])'), 'responde (detiene el trabajo): ¿Cuál? [Q1] (para Pagos [pagos])');
  assert.match(said('answer: ¿Cuál? [Q1] (for Pagos (v2) [pagos]); meanwhile the work goes on with Efectivo'), /\(para Pagos \(v2\) \[pagos\]\); mientras tanto/);
  // a decision of a change whose title has parentheses, as the board writes it: no English and no command left
  assert.equal(said('decide: Cobrar al final (o antes) (a costly decision nobody specified, in Pagos (v2) [pagos]; it stays, or it changes: buddy slice accept-card pagos)'), 'decide: Cobrar al final (o antes)');
  // the warnings of the order are counted by their number, not as one line
  const two = [{ kind: 'order', text: '2 warnings in the order of what you asked for: a | b', ref: null }];
  assert.match(alsoText(waitsOf({ waiting: two }), 'en'), /2 warnings on the order of your requests/);
  assert.match(alsoText(waitsOf({ waiting: two }), 'es'), /2 avisos/);
  // the warnings of the order, as the program itself writes them
  const ask = (id, text, priority, on, extra = {}) => ({ id, text, ...(priority ? { priority } : {}), ...(on ? { depends_on: [{ id: on, origin: 'human' }] } : {}), ...extra });
  const warned = items => said(orderWarningsText(items, requestOrder(items).warnings));
  assert.equal(warned([ask('RQ1', 'Pagar', 'must', 'RQ2'), ask('RQ2', 'Entrar', 'could')]), '1 aviso sobre el orden de lo que pediste: Pagar [RQ1] (Must) depende de Entrar [RQ2] (Could): debería ser Must también');
  assert.match(warned([ask('RQ1', 'Pagar', 'must', 'RQ2'), ask('RQ2', 'Entrar')]), /depende de Entrar \[RQ2\] \(sin prioridad\): debería ser Must también$/);
  assert.match(warned([ask('RQ1', 'Pagar', 'must', 'RQ2'), ask('RQ2', 'Entrar', 'must', null, { destination: 'excluded', reason: 'ahora no' })]), /depende de Entrar \[RQ2\], que quedó fuera: ahora no$/);
  assert.match(warned([ask('RQ1', 'Pagar', 'must', 'RQ2'), ask('RQ2', 'Entrar', 'must', null, { destination: 'excluded', to: 'login' })]), /que quedó fuera por login$/);
  assert.match(warned([ask('RQ1', 'Pagar', 'must', 'RQ2'), ask('RQ2', 'Entrar', 'must', null, { destination: 'deferred', reason: 'después' })]), /que se dejó para después: después$/);
  assert.match(warned([ask('RQ1', 'Pagar', 'must', 'RQ2'), ask('RQ2', 'Entrar', 'must', 'RQ1')]), /un ciclo: .* dependen entre sí; van al final, por orden de número$/);
  assert.match(said('review the milestone with Buddy, then accept it: Uno [m1] (every change of it is accepted)'), /^revisa el hito con Buddy y después acéptalo: Uno \[m1\] \(todos/);
  assert.equal(alsoText(waitsOf(BUSY), 'es'), 'Además: 8 pedidos sin destino · 2 suposiciones sin confirmar');
  assert.doesNotMatch(alsoText(w, 'en') + alsoText(w, 'es'), /to look at|por ver/);
});

test('AC4: change by change, the one with most decisions first, each with its decisions and its button to try and accept', () => {
  const [g, loose] = waitsOf(BUSY).groups;
  assert.deepEqual(g.changes.map(c => [c.id, c.decisions]), [['search', 5], ['loans', 3], ['returns', 3], ['holds', 2], ['fines', 1], ['shelves', 0], ['labels', 0], ['stock', 0]]);
  assert.equal(loose.changes[0].id, 'backup');
  assert.deepEqual(g.changes[0].lines.map(l => ask(l, 'en')), [1, 2, 3, 4, 5].map(n => `I want to decide about [search#${n}]`).concat('Show me the summary to accept [search]'));
  assert.equal(ask(g.button, 'en'), 'I want to review the changes of the milestone [everyday]', 'the group keeps its button');
});

test('AC4, A3: what was unfolded and opened stays until something new waits', () => {
  const w = waitsOf(BUSY);
  const was = { ...foldOf(null, w), open: true, opened: ['search'] };
  assert.deepEqual([foldOf(was, w).open, foldOf(was, w).opened], [true, ['search']]);
  const more = waitsOf({ ...BUSY, waiting: [...BUSY.waiting, q(false)] });
  assert.deepEqual([foldOf(was, more).open, foldOf(was, more).opened], [false, []]);
});

test('AC5: the milestone says where it stands without naming a stage that has no change', () => {
  const s = (spec, dev, built, done) => ({ spec, dev, built, done, total: spec + dev + built + done });
  assert.equal(milestoneText(s(0, 0, 8, 0), 'en'), 'Its 8 changes are built; you have yet to accept them');
  assert.equal(milestoneText(s(0, 0, 8, 0), 'es'), 'Los 8 cambios están construidos; falta que los aceptes');
  assert.equal(milestoneText(s(0, 2, 6, 0), 'en'), 'Of its 8 changes: 2 in development · 6 built, not accepted');
  assert.doesNotMatch(milestoneText(s(0, 0, 8, 0), 'en'), /0 of|specification|development/);
  assert.equal(milestoneText(s(1, 0, 0, 0), 'es'), 'Su cambio está en especificación');
  assert.equal(milestoneText(s(0, 0, 0, 0), 'en'), 'No changes yet');
});

test('AC6: nothing being built and nothing queued is one line, with the limit as the reason when it is reached', () => {
  assert.equal(idleText({ count: 12, limit: 5 }, 'en'), 'Nothing is being built: 12 changes wait to be tried and the limit is 5');
  assert.equal(idleText({ count: 12, limit: 5 }, 'es'), 'Nadie está construyendo: 12 cambios esperan que los pruebes y el límite es 5');
  for (const u of [null, { count: 2, limit: 5 }]) assert.equal(idleText(u, 'en'), 'Nothing is being built and nothing is queued.');
});

test('AC7: rework and check times are rows of one name and one figure, the slowest change first, with no split by part or machine', () => {
  const n = numbersOf(BUSY, BUSY.milestones[0], 'en');
  assert.deepEqual(n.rework[1], ['Sent back after delivery', '8']);
  assert.deepEqual(n.checks.slice(0, 2), [['The stock change', '17 min'], ['The labels change', '16 min']]);
  assert.deepEqual(n.checks.slice(-2), [['The whole milestone', '108 min'], ['Checks not measured', '2']]);
  assert.doesNotMatch(JSON.stringify(n), /reviewer|Windows|scan/);
});

test('AC8: with three things or fewer waiting nothing is folded', () => {
  const three = { waiting: BUSY.waiting.filter(w => ['search', 'loans', 'backup'].includes(w.ref?.split('#')[0])) };
  assert.equal(isLong(waitsOf(three)), false, 'three changes, however many decisions they hold');
  assert.equal(isLong(waitsOf({ waiting: [...three.waiting, q(false)] })), true);
});

// Antigravity's page itself.
async function runPage(board, language = 'en') {
  const src = fs.readFileSync(PAGE, 'utf8').replace(/^import .*$/gm, '');
  const calls = [], timers = new Map(), heard = {};
  let clock = 0, ids = 0;
  const node = tag => { const n = { tag, dataset: {}, kids: [], textContent: '', setAttribute: (k, v) => { n[k] = v; }, append: (...k) => n.kids.push(...k), replaceChildren: (...k) => { n.kids = k; }, querySelector: () => null }; return n; };
  const root = node('div'), status = node('div');
  const document = { hidden: false, activeElement: null, documentElement: {}, getElementById: id => (id === 'root' ? root : status), createElement: node, addEventListener: (name, f) => { heard[name] = f; } };
  class App {
    connect() { return Promise.resolve(); }
    getHostContext() { return undefined; }
    callServerTool() { return new Promise((resolve, reject) => calls.push({ resolve, reject })); }
  }
  const env = { ...words, ask, App, applyDocumentTheme() {}, applyHostStyleVariables() {}, document, CSS: { escape: x => x }, performance: { now: () => clock },
    setTimeout: (f, ms) => { timers.set(++ids, { f, ms }); return ids; }, clearTimeout: id => timers.delete(id) };
  new Function(...Object.keys(env), src)(...Object.values(env));
  const settle = () => new Promise(r => setImmediate(r));
  const all = n => (typeof n === 'string' ? [] : [n, ...n.kids.flatMap(all)]);
  const textOf = n => (typeof n === 'string' ? n : n.kids.map(textOf).join('') || n.textContent);
  const rows = n => (n.className?.split(' ').includes('pair') || n.kids.some(k => typeof k === 'string') ? [textOf(n)] : n.kids.flatMap(rows));   // a row of a name and a figure is one text
  const snap = b => ({ ...fromBoard(b, language), project: '/p' });
  const p = {
    calls, settle, snap,
    answer: async (s = snap(board), took = 0) => { clock += took; calls.at(-1).resolve({ structuredContent: s }); await settle(); },
    fail: async () => { calls.at(-1).reject(new Error('HooksError: $.process.run(node) aborted')); await settle(); },
    waits: () => [...timers.values()].map(t => t.ms),
    tick: async () => { for (const t of [...timers.values()]) t.f(); await settle(); },
    // Everything in view, one text per element that holds text of its own, in the order drawn.
    text: () => rows(root),
    whole: () => [...p.text(), status.textContent].join('\n'),
    buttons: () => all(root).filter(n => n.tag === 'button').map(n => n['data-key']),
    press: async key => { all(root).find(n => n['data-key'] === key).onclick(); await settle(); },
  };
  await settle();
  return p;
}
const at = (texts, re) => texts.findIndex(t => re.test(t));

test('AC1: in Antigravity, what waits comes first, then the milestone, then now and next, and last the button of rework and times, folded', async () => {
  const p = await runPage({ ...BUSY, current: [{ id: 'x', title: 'Being built' }] }); await p.answer();
  const t = p.text();
  const order = [/^library$/, /^12 changes wait for you$/, /^Milestone: Everyday use$/, /^Now$/, /^Next$/, /^See rework and times$/, /^Refresh$/].map(re => at(t, re));
  assert.ok(order.every(i => i >= 0), String(order)); assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.doesNotMatch(p.whole(), /Sent back after delivery|The whole milestone/);
});

test('AC2, AC3, AC4, AC6: in Antigravity, folded it counts changes, and one button unfolds them; a change opens to its decisions and buttons', async () => {
  const p = await runPage({ ...BUSY, waiting: [...BUSY.waiting, q(true)], view: [q(true), ...BUSY.view] }); await p.answer();
  assert.match(p.whole(), /12 changes wait for you\n/); assert.match(p.whole(), /Everyday use8 changes\nwith 14 decisions inside/); assert.match(p.whole(), /Changes of no milestone4 changes\nwith 1 decision inside/);
  assert.match(p.whole(), /Also: 8 requests without a destination · 2 assumptions not confirmed\n/);
  assert.match(p.whole(), /Nothing is being built: 12 changes wait to be tried and the limit is 5/);
  assert.deepEqual(p.buttons().filter(k => k.startsWith('ask:')), ['ask:q1', 'ask:everyday', 'ask:outside'], 'folded: the question first, and each group its button');
  await p.press('fold');
  assert.deepEqual(p.buttons().filter(k => k.startsWith('open:')).slice(0, 3), ['open:search', 'open:loans', 'open:returns']);
  assert.ok(at(p.text(), /^The search change5 decisions$/) >= 0, 'one line with how many decisions it holds');
  await p.press('open:search');
  for (const key of ['ask:search#1', 'ask:search#5', 'ask:search']) assert.ok(p.buttons().includes(key), key);
});

test('AC7: in Antigravity, rework and times unfold into rows', async () => {
  const p = await runPage(BUSY); await p.answer(); await p.press('numbers');
  assert.match(p.whole(), /Sent back after delivery8/); assert.ok(at(p.text(), /^The stock change17 min$/) < at(p.text(), /^The labels change16 min$/));
});

test('AC8: in Antigravity, with three things or fewer everything is in view, in Spanish too', async () => {
  const p = await runPage({ waiting: BUSY.waiting.filter(w => ['search', 'loans'].includes(w.ref?.split('#')[0])), slices: BUSY.slices }, 'es'); await p.answer();
  assert.deepEqual(p.buttons().filter(k => k === 'fold' || k.startsWith('open:')), []);
  assert.equal(p.buttons().filter(k => k.startsWith('ask:')).length, 10); assert.match(p.whole(), /2 cambios esperan por ti/);
});

test('AC9: with no answer Antigravity\'s page keeps what it showed, in its language, with its time and one line, and no error text of a program', async () => {
  const p = await runPage(BUSY, 'es'); await p.answer();
  const before = p.text().filter(t => !/^Actualizado/.test(t));
  await p.tick(); await p.fail();
  assert.deepEqual(p.text().filter(t => !/^Actualizado/.test(t)), before);
  assert.match(p.whole(), /\nActualizado \d.*· No pude actualizar ahora; lo intentaré de nuevo$/);
  await p.tick(); await p.answer({ lang: 'es', error: { code: 'noAnswer' }, project: '/p' });   // the server's own answer when the board gave none
  assert.deepEqual(p.text().filter(t => !/^Actualizado/.test(t)), before);
  assert.doesNotMatch(p.whole(), /HooksError|aborted/);
  await p.tick(); await p.answer();
  assert.doesNotMatch(p.whole(), /No pude actualizar/);
});

test('AC9: a page that never had an answer shows the failure alone, without the program\'s error text', async () => {
  const p = await runPage(BUSY); await p.fail();
  assert.match(p.whole(), /The board did not answer; I will try again\./);
  assert.doesNotMatch(p.whole(), /HooksError|aborted|Updated/);
});

test('AC10: Antigravity\'s page asks every minute, waits ten times a slow answer and at most ten minutes, and the button asks at once', async () => {
  const p = await runPage(BUSY); await p.answer();
  assert.deepEqual(p.waits(), [60_000]);
  await p.tick(); await p.answer(undefined, 20_000); assert.deepEqual(p.waits(), [200_000], '20 s: asked again after 3 min 20 s');
  await p.tick(); await p.answer(undefined, 90_000); assert.deepEqual(p.waits(), [600_000]);
  const n = p.calls.length; await p.press('refresh'); assert.equal(p.calls.length, n + 1);
});
