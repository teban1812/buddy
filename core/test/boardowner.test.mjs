import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startSlice, startMilestone, moveSlice } from '../src/slicestore.mjs';
import { loadBoard, boardHtml } from '../src/board.mjs';
import { docLanguage } from '../src/context.mjs';
import { withWays } from './_ready.helper.mjs';

// show-where-the-owner-stands: the board's first line says where the owner stands and what to do now (AC1), counts what waits once (AC2) and lists each change once (AC3),
// opens in the panel's language and marks the records with the project's (AC4), shows no code without its description (AC5), names the project and says one thing for
// "waiting for you" (AC6), and its look stays readable in light, dark and narrow (AC7).
const NOW = '2026-10-31T18:00:00Z';
const lang = h => h.replace(/<span lang="(?:en|es)">(.*?)<\/span>/g, '$1');
const en = h => lang(h).replace(/<span data-l="es">.*?<\/span>/g, '').replace(/<span data-l="en">(.*?)<\/span>/g, '$1');
const es = h => lang(h).replace(/<span data-l="en">.*?<\/span>/g, '').replace(/<span data-l="es">(.*?)<\/span>/g, '$1');
const plain = h => h.replace(/<style>[\s\S]*?<\/style>|<script>[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const row = (id, title, status, o = {}) => ({ id, title, kind: 'feat', status, change: null, milestone: null, updated: NOW, steps: { done: 0, total: 0 }, priority: null, waits_for: [], abandoned_deps: [], assurance: null, merge: null, howto: [], screens: [], departures: 0, ...o });
const mil = (id, title, status, o = {}) => ({ id, title, status, rank: 1, request: null, changes: { accepted: 0, total: 0 }, ...o });
const base = o => ({ now: NOW, project: 'Atlas', current: [], next: null, waiting: [], requests: null, decisions: null, milestones: [], slices: [], ...o });
const tryItem = (r, extra = '') => ({ kind: 'accept', text: `try and accept: ${r.title} [${r.id}]${extra}`, ref: r.id, since: NOW });
// a milestone in review: three changes wait for the owner (one with a departure), one more is being built
const review = () => {
  const s = [row('a', 'Alpha', 'delivered', { milestone: 'm1', rank: 1, departures: 1, howto: [{ criterion: 'AC1', steps: 'Open the list', expect: 'It lists books' }] }), row('b', 'Beta', 'delivered', { milestone: 'm1' }), row('c', 'Gamma', 'delivered', { milestone: 'm1' }), row('d', 'Delta', 'building', { milestone: 'm1' })];
  return base({ milestones: [mil('m1', 'First release', 'building', { changes: { accepted: 0, total: 4 } })], slices: s, current: [{ id: 'd', title: 'Delta' }],
    waiting: [tryItem(s[0], ' (1 departure from the prototype to decide)'), tryItem(s[1]), tryItem(s[2])] });
};

test('AC1 the first thing is one line with the milestone, its stage and the one thing to do, and it changes when nothing is for the owner', () => {
  const html = boardHtml(review()); const line = /<p class="where[^"]*">([\s\S]*?)<\/p>/.exec(html);
  assert.ok(line, 'the line exists'); assert.ok(html.indexOf('class="where') < html.indexOf('class="tiles"'));
  assert.match(plain(en(line[1])), /First release \[m1\].*Try and accept 3 changes; start with «Alpha»/);
  assert.match(plain(es(line[1])), /Prueba y acepta 3 cambios; empieza por «Alpha»/);
  const b = review(); b.slices = b.slices.map(r => (r.status === 'delivered' ? { ...r, status: 'accepted' } : r)); b.waiting = [];
  assert.match(plain(en(/<p class="where[^"]*">([\s\S]*?)<\/p>/.exec(boardHtml(b))[1])), /Nothing: Buddy is building «Delta»/);
});

test('AC2 one number: the top line, the heading and the milestone give the count of changes, and a group never stands for one', () => {
  const html = en(boardHtml(review()));
  assert.match(html, /Waiting for you \(3\)/); assert.match(html, /Try and accept 3 changes; start with/); assert.match(html, /Waiting for you: try and accept 3 changes/);
  assert.doesNotMatch(html, /Waiting for you \((1|2)\)|3 changes wait for your acceptance|Your turn/);
  const one = review(); one.view = [{ kind: 'accept', text: 'First release [m1]: 3 changes wait for your acceptance (see each and answer: buddy milestone review m1)', ref: 'm1', since: NOW, under: [] }];
  assert.match(en(boardHtml(one)), /Waiting for you \(3\)/);   // the group line of the text view is one entry; the page counts the changes
});

test('AC3 a change that waits for the owner is listed once, with its state, its departures and how to try it', () => {
  const html = en(boardHtml(review()));
  assert.equal((html.match(/Beta/g) || []).length, 1); assert.equal((html.match(/Gamma/g) || []).length, 1);
  assert.equal((html.match(/Alpha/g) || []).length, 2);   // its card, and the owner's line that starts with it
  assert.match(html, /<b>Alpha<\/b>[\s\S]*?1 departure from the prototype to decide[\s\S]*?How to try it \(1\)[\s\S]*?Open the list/);
});

test('AC4 the page opens in the panel language, the records are marked with the documentation language', () => {
  const b = { ...review(), panelLang: 'es', docLang: 'es' }; const raw = boardHtml(b);
  assert.match(raw, /<html lang="es"/); assert.match(raw, /data-default="es"/); assert.match(raw, /<span lang="es">First release<\/span>/); assert.doesNotMatch(raw, /<span lang="en">/);
  const plainRaw = boardHtml(review()); assert.match(plainRaw, /<html lang="en"/); assert.match(plainRaw, /<span lang="en">Alpha<\/span>/);
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bo-')); fs.mkdirSync(path.join(d, 'docs'));
  assert.equal(docLanguage(d), 'en');
  fs.writeFileSync(path.join(d, 'docs', 'context.md'), '# Contexto\n\n## Restricciones\n\n- La documentación de este proyecto se mantiene en español. `human`\n');
  assert.equal(docLanguage(d), 'es'); assert.equal(loadBoard(d, NOW, { panelLang: 'es' }).docLang, 'es'); assert.equal(loadBoard(d, NOW, { panelLang: 'es' }).panelLang, 'es');
  fs.writeFileSync(path.join(d, 'docs', 'context.md'), '# Context\n\n- The documentation is kept in English; the owner speaks Spanish. `human`\n'); assert.equal(docLanguage(d), 'en');
});

test('AC5 no command and no code without its description reach the owner', () => {
  const b = review(); b.waiting.push({ kind: 'proposed', text: '2 priorities proposed by Buddy wait for your confirmation (buddy requests confirm --priorities, or change the ones you disagree with)', ref: null, since: null });
  b.departures = [{ rule: 'DOC-1', text: 'Every change updates the documentation it makes stale', file: 'docs/standards/general/standards.md', id: 'D-1', title: 'Keep the old way', adr: 'docs/decisions/D-1.md' }];
  const t = plain(en(boardHtml(b)));
  assert.doesNotMatch(t, /buddy [a-z]+|docs\/decisions|standards\.md/); assert.match(t, /2 priorities proposed by Buddy wait for your confirmation/);
  assert.match(t, /DOC-1: Every change updates the documentation it makes stale/); assert.match(t, /Keep the old way \[D-1\]/);
  assert.match(boardHtml(b), /<details class="fold"><summary><b>[^<]*<span data-l="en">For the Standards Owner/);   // out of the owner's reading path
});

test('AC6 the project is in the tab and the heading, and the state has one wording', () => {
  const raw = boardHtml(review()); assert.match(raw, /<title>Atlas · Buddy board<\/title>/); assert.match(raw, /data-title-es="Atlas · Tablero de Buddy"/); assert.match(raw, /<h1>Atlas · /);
  const h = en(raw); for (const old of ['Ready for you to try', 'Your turn', 'wait for your acceptance', 'Needs you to accept']) assert.ok(!h.includes(old), old);
  assert.equal((es(raw).match(/Te toca|Para que la pruebes|esperan tu aceptación/g) || []).length, 0);
  assert.ok((h.match(/Waiting for you/g) || []).length >= 3);
});

test('AC7 the look: the owner line carries the state in colour and in words, in light and dark, and wraps in a narrow panel', () => {
  const css = /<style>([\s\S]*?)<\/style>/.exec(boardHtml(review()))[1];
  assert.match(css, /\.where\{[^}]*border-left:[^}]*var\(--/); assert.match(css, /\.where\.owner\{[^}]*var\(--owner/); assert.match(css, /\.where\{[^}]*flex-wrap:wrap/);
  assert.match(boardHtml(review()), /<p class="where owner"/); assert.match(css, /prefers-color-scheme:dark/);
  const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const tok = block => Object.fromEntries([...block.matchAll(/--([a-z-]+):(#[0-9a-f]{6})/g)].map(([, k, v]) => [k, v]));
  const light = tok(/:root\{([^}]*)\}/.exec(css)[1]); const dark = tok(/prefers-color-scheme:dark\)\{:root\{([^}]*)\}/.exec(css)[1]);
  for (const t of [light, dark]) for (const bg of ['owner-bg', 'agent-bg', 'define-bg']) for (const ink of ['ink', 'mute']) assert.ok(ratio(t[ink], t[bg]) >= 4.5, `${ink} on ${bg}: ${ratio(t[ink], t[bg])}`);   // the line's words on each of its three backgrounds, in light and in dark
});

test('the real records give the same top line, the same count and the milestone once', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bo-')); fs.mkdirSync(path.join(d, 'docs')); fs.mkdirSync(path.join(d, '.git'));
  const m = startMilestone({ repo: d, title: 'Release one', request: 'r', criteria: ['x'], excludes: ['Nothing beyond the criteria above'] }); withWays(d, m.id); for (const to of ['ready', 'building']) moveSlice(d, m.id, to);
  for (const t of ['Save books', 'Remove a book']) { const c = startSlice({ repo: d, title: t, request: 'r', criteria: ['Works'], excludes: ['Nothing beyond the criteria above'], milestone: m.id }); withWays(d, c.id); for (const to of ['ready', 'building', 'delivered']) moveSlice(d, c.id, to); }
  const html = en(boardHtml(loadBoard(d, NOW)));
  assert.match(html, /Try and accept 2 changes; start with «/); assert.match(html, /Waiting for you \(2\)/); assert.equal((html.match(/Remove a book/g) || []).length, 1 + (html.includes('start with «Remove a book»') ? 1 : 0));
});

test('AC2 with a question, a merge and a request waiting beside the changes, the heading, the line and the path give the same number of changes', () => {
  const b = review();
  b.waiting.push({ kind: 'question', text: 'answer: What format? [Q-1]', since: NOW }, { kind: 'merge', text: 'merge branch x into main: 1 slice accepted', since: NOW }, { kind: 'request', text: '1 of what you asked for has no destination yet: Item [RQ1]', since: NOW });
  const html = en(boardHtml(b));
  assert.match(html, /Waiting for you \(3\)/); assert.match(html, /Try and accept 3 changes; start with/);
  assert.doesNotMatch(html, /Waiting for you \((4|5|6)\)/); assert.match(html, /What format\?/); assert.match(html, /Besides the changes:/);
  const q = review(); q.waiting = q.waiting.slice(3).concat({ kind: 'question', text: 'answer: What format? [Q-1]', since: NOW }); q.slices = q.slices.map(r => ({ ...r, status: r.status === 'delivered' ? 'accepted' : r.status }));
  const h = en(boardHtml(q)); assert.doesNotMatch(h, /Waiting for you \(\d+\)/); assert.match(h, /Waiting for you/);
});

test('AC1 AC3 with two live milestones the line names the milestone of its change, and that change is on the page', () => {
  const s = [row('a', 'Alpha work', 'building', { milestone: 'm1' }), row('x', 'Beta done one', 'delivered', { milestone: 'm2' }), row('y', 'Beta done two', 'delivered', { milestone: 'm2' })];
  const b = base({ milestones: [mil('m1', 'Alpha release', 'building', { changes: { accepted: 0, total: 1 } }), mil('m2', 'Beta release', 'building', { rank: 2, changes: { accepted: 0, total: 2 } })], slices: s, current: [{ id: 'a', title: 'Alpha work' }], waiting: [tryItem(s[1]), tryItem(s[2])] });
  const html = boardHtml(b); const line = plain(en(/<p class="where[^"]*">([\s\S]*?)<\/p>/.exec(html)[1]));
  assert.match(line, /Beta release \[m2\].*Try and accept 2 changes; start with «Beta done one»/);
  const page = en(html); assert.match(page, /<b>Beta done one<\/b>/); assert.match(page, /<b>Beta done two<\/b>/);
});
