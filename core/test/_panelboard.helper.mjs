// A made-up board with the shape of a busy project (order-panel-by-what-waits, AC2): 12 changes wait, 8 of the open milestone with 14 decisions inside and 4 of no
// milestone with 1, plus 8 requests with no destination and 2 assumptions not confirmed. The board groups the changes with nothing to decide in one line.
const IN = { search: 5, loans: 3, returns: 3, holds: 2, fines: 1, shelves: 0, labels: 0, stock: 0 };
const OUT = { backup: 1, theme: 0, logs: 0, print: 0 };
const title = id => `The ${id} change`;
const accept = (id, tail = '') => ({ kind: 'accept', text: `try and accept: ${title(id)} [${id}]${tail}`, ref: id, since: null });
const decide = (id, n) => ({ kind: 'accept', text: `decide: Choice ${n} of ${id} (a costly decision nobody specified, in ${title(id)} [${id}]; it stays, or it changes: buddy slice accept-card ${id})`, ref: `${id}#${n}`, since: null });
const ids = [...Object.keys(IN), ...Object.keys(OUT)];
const DEPARTS = ['labels', 'stock'];
const waiting = [
  ...ids.map(id => accept(id, DEPARTS.includes(id) ? ' (1 departure from the prototype to decide)' : '')),
  ...Object.entries({ ...IN, ...OUT }).flatMap(([id, n]) => Array.from({ length: n }, (_, i) => decide(id, i + 1))),
  { kind: 'request', text: '8 of what you asked for have no destination yet: Sign in [RQ1]', ref: null, since: null },
  { kind: 'assumed', text: '2 assumed default(s) not confirmed', ref: null, since: null },
];
const group = (ref, text, members) => ({ kind: 'accept', ref, since: null, count: members.filter(id => !DEPARTS.includes(id)).length, text, under: waiting.filter(w => DEPARTS.includes(w.ref) && members.includes(w.ref)) });
export const BUSY = {
  now: '2027-01-01T19:05:00Z', project: 'library', current: [], next: null, untried: { count: 12, limit: 5 },
  slices: [...Object.keys(IN).map((id, i) => ({ id, title: title(id), change: null, milestone: 'everyday', status: 'delivered', check_times: { measured: 1, not_measured: 0, machines: [{ machine: 'Windows', checks: 1, minutes: 10 + i, parts: [{ part: 'reviewer', minutes: 10 + i }] }] } })),
    ...Object.keys(OUT).map(id => ({ id, title: title(id), change: null, milestone: null, status: 'delivered' }))],
  milestones: [{ id: 'everyday', title: 'Everyday use', status: 'building', changes: { accepted: 0, total: 8 }, stages: { spec: 0, dev: 0, built: 8, done: 0, total: 8 }, groups: { done: 0, owner: 8, agent: 0, define: 0 },
    rework: { built: 8, after_delivery: 8, to_definition: 0, rounds: 31, fixes: 0, partial: 0, qa: { breaks: 38, unwritten: 14, unclassified: 11 } },
    check_times: { measured: 8, not_measured: 2, machines: [{ machine: 'Windows', checks: 8, minutes: 108, parts: [{ part: 'reviewer', minutes: 108 }] }] } }],
  waiting,
  view: [
    group('everyday', 'Everyday use [everyday]: 6 changes wait for your acceptance (see each and answer: buddy milestone review everyday)', Object.keys(IN)),
    group(null, 'Outside any milestone: 4 changes wait for your acceptance (see them: buddy slice list, then buddy slice accept-card <change>)', Object.keys(OUT)),
    ...waiting.filter(w => !w.text.startsWith('try and accept:')),
  ],
};
