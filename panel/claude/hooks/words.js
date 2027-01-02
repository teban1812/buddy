// What waits for the owner is composed in English by Buddy's program (`buddy board --json`: `view`, else `waiting`); the panel shows it in
// Spanish with the same table as the board's page (`ES` in core/src/board.mjs). The panel cannot import from core (it is installed apart),
// so this is a copy, and core/test/panelwords.test.mjs fails when the two differ: change both together.
const n1 = (n, one, many) => (n === '1' ? one : many)
export const ES = [[/^try and accept: /, 'prueba y acepta: '], [/^decide: /, 'decide: '], [/^accept the milestone: /, 'acepta el hito: '], [/^answer: /, 'responde: '], [/^answer \(it stops the work\): /, 'responde (detiene el trabajo): '], [/^stops the work: /, 'detiene el trabajo: '],
  [/: the work stopped after several reviews and needs your decision$/, ': el trabajo se detuvo tras varias revisiones y necesita tu decisión'],
  [/^merge branch (.+) into (.+): (\d+) slices? accepted$/, (_, br, tr, n) => `integra la rama ${br} en ${tr}: ${n} ${n1(n, 'cambio aceptado', 'cambios aceptados')}`],
  [/: (\d+) changes wait for your acceptance \(see each and answer: /, ': $1 cambios esperan tu aceptación (míralos y responde: '],
  [/^Outside any milestone: (\d+) changes wait for your acceptance \(see them: /, 'Sin hito: $1 cambios esperan tu aceptación (míralos: '],
  [/you asked to change (.+), so it goes to rework/, 'pediste cambiar $1, así que vuelve a Dev'],
  [/(\d+) departures? from the prototype to decide/, (_, n) => `${n} ${n1(n, 'desviación', 'desviaciones')} del prototipo por decidir`],
  [/the reviews left (\d+) notes?/, (_, n) => `las revisiones dejaron ${n} ${n1(n, 'nota', 'notas')}`],
  [/^risk appetite: /, 'apetito de riesgo: '],
  [/(\d+) risk-appetite line\(s\) not confirmed by the owner and not accepted as assumed$/, (_, n) => `${n} ${n1(n, 'línea sin confirmar por el dueño ni aceptada como supuesta', 'líneas sin confirmar por el dueño ni aceptadas como supuestas')}`],
  [/the "([^"]+)" section has no line yet$/, 'la sección "$1" aún no tiene líneas'],
  [/the context has no "([^"]+)" section$/, 'el contexto no tiene sección "$1"'],
  [/the context names "([^"]+)" as its risk section \(risk_section in its header\), and (the section has no line yet|it has no section with that heading)$/, (_, name, why) => `el contexto nombra "${name}" como su sección de riesgo (risk_section en su encabezado), y ${why.startsWith('the') ? 'la sección aún no tiene líneas' : 'no tiene ninguna sección con ese título'}`],
  [/^(\d+)( Must)? of what you asked for (?:has|have) no destination yet: /, (_, n, m) => `${n}${m || ''} de lo que pediste aún no ${n1(n, 'tiene', 'tienen')} destino: `],
  [/ \| and (\d+) more\b/, ' | y $1 más']]
export const es = text => ES.reduce((s, [re, to]) => s.replace(re, to), text)
// What a line of "what waits" shows: no command of Buddy's program (the button does it) and no code of a milestone on a group line. The board adds the commands in
// brackets or as a clause ("; confirm or correct each with buddy ...", ": read it whole and approve it with buddy ..."); they are cut here, after `es` (whose
// table needs the English bracket to match). The text board and the page keep them.
const orderEs = t => t.replace(/\((no priority)\)/g, '(sin prioridad)').replace(/^(.*) depends on (.*): it should be (Must|Should|Could) too(?= |$)/, '$1 depende de $2: debería ser $3 también')
  .replace(/^(.*) depends on (.*), which is excluded: /, '$1 depende de $2, que quedó fuera: ').replace(/^(.*) depends on (.*), which is excluded by /, '$1 depende de $2, que quedó fuera por ').replace(/^(.*) depends on (.*), which is deferred: /, '$1 depende de $2, que se dejó para después: ')
  .replace(/^a cycle: (.*) depend on each other; they go last, in id order/, 'un ciclo: $1 dependen entre sí; van al final, por orden de número')
// Board lines the page's table does not have, said in Spanish here only.
const MORE_ES = [[/^(\d+) assumed default\(s\) not confirmed$/, (_, n) => `${n} ${n1(n, 'suposición sin confirmar', 'suposiciones sin confirmar')}`],
  [/^(\d+) (?:priority|priorities) proposed by Buddy waits? for your confirmation/, (_, n) => `${n} ${n1(n, 'prioridad que propuso Buddy espera', 'prioridades que propuso Buddy esperan')} tu confirmación`],
  [/^(\d+) (?:dependency|dependencies) Buddy proposed waits? for your confirmation/, (_, n) => `${n} ${n1(n, 'dependencia que propuso Buddy espera', 'dependencias que propuso Buddy esperan')} tu confirmación`],
  [/^review the milestone with Buddy, then accept it: (.+) \(every change of it is accepted\)$/, 'revisa el hito con Buddy y después acéptalo: $1 (todos sus cambios están aceptados)'],
  [/^(responde(?: \(detiene el trabajo\))?: .*) \(for (.+ \[[^\]]+\])\)(?=$|; meanwhile )/, '$1 (para $2)'],
  [/; meanwhile the work goes on with the default$/, '; mientras tanto, el trabajo sigue con lo que se asumió'], [/; meanwhile the work goes on with /, '; mientras tanto, el trabajo sigue con: '],
  [/^(\d+) warnings? in the order of what you asked for: /, (_, n) => `${n} ${n1(n, 'aviso', 'avisos')} sobre el orden de lo que pediste: `],
  // its warnings, as requestOrder writes them (core/src/requests.mjs), up to three in one line
  [/^(\d+ avisos? sobre el orden de lo que pediste: )(.*)$/, (_, head, body) => head + body.split(' | ').map(orderEs).join(' | ')],
  [/the record (\S+) of the step (\S+) is missing$/, 'falta el registro $1 del paso $2'],
  [/(\d+) line\(s\) of (\S+), the record of the step (\S+), wait for your confirmation: (.*?)(?=; confirm or correct|$)/, (_, n, r, s, ls) => `${n} ${n1(n, 'línea', 'líneas')} de ${r}, el registro del paso ${s}, ${n1(n, 'espera', 'esperan')} tu confirmación: ${ls.replace(/\bline (\d+) \(/g, 'línea $1 (')}`],
  [/(\S+), the record of the step (\S+), changed after you approved it \(([^()]*)\)/, '$1, el registro del paso $2, cambió después de que lo aprobaste ($3)'],
  [/(\S+), the record of the step (\S+), waits for your approval/, '$1, el registro del paso $2, espera tu aprobación']]
export const shown = (text, code) => (code === 'es' ? MORE_ES.reduce((s, [re, to]) => s.replace(re, to), es(text)) : text)
  .replace(/\s*\((?:[^()]|\([^()]*\))*\bbuddy (?:[^()]|\([^()]*\))*\)/g, '')   // a title inside may have its own parentheses
  .replace(/;\s*confirm or correct each with buddy .*$/, '')
  .replace(/[:,]\s*(?:then )?read it whole and approve it with buddy .*$/, '')
  .replace(/ \[[^\]]*\](?=: \d+ (?:changes wait for your|cambios esperan tu))/, '')
// The act a button names, by what waits: the same rules as the request it writes (register.tsx `ask`, view.js `ask`).
export const actOf = w => {
  if (w.kind === 'accept' && /^accept the milestone:/.test(w.text)) return 'milestone'
  if (w.kind === 'accept' && /^decide:/.test(w.text)) return 'decide'
  if (w.kind === 'accept' && (w.count != null || /changes wait for your acceptance/.test(w.text))) return w.ref ? 'group' : 'groupNone'
  if (w.kind === 'accept') return 'accept'
  if (w.kind === 'answer') return 'answer'
  if (w.kind === 'merge') return 'merge'
  return 'other'
}
// What waits for the owner, change by change (order-panel-by-what-waits): read from the board's `view` and `waiting` (a line in both is taken once), in changes, with
// each change's decisions inside it and never beside it. A line of kind `accept` that says "try and accept" or "decide" belongs to a change (its ref, or a piece of
// it, `piece#n`); the board's group lines give only their count and their button; every other line belongs to no change and is named and numbered in `also`.
export const FOLD_AT = 3
const isGroup = w => ['group', 'groupNone'].includes(actOf(w))
// A line that stops the work (the board says so, in `stops` or in its words) goes first, with the questions.
const STOPS = /^(answer \(it stops the work\): |stops the work: |decide: .*: the work stopped after several reviews)/
const flat = ws => (ws ?? []).flatMap(w => [w, ...flat(w.under)])
const OWN = /^(try and accept|decide): /
export function waitsOf(b) {
  const rows = new Map((b.slices ?? []).map(r => [r.id, r]))
  const held = (b.view ?? b.waiting ?? []).filter(isGroup)
  const under = new Map(held.flatMap(g => flat(g.under).map(u => [u.ref, g.ref ?? null])))
  const items = new Map()
  for (const w of [...flat(b.waiting), ...flat(b.view)]) if (!isGroup(w)) items.set(`${w.kind}|${w.ref ?? ''}|${w.text}`, { kind: w.kind, text: w.text, ref: w.ref ?? null, ...(w.stops || STOPS.test(w.text) ? { stops: true } : {}) })
  const own = new Map(), loose = []
  for (const w of items.values()) {
    const ref = w.kind === 'accept' && w.ref && OWN.test(w.text) ? w.ref.split('#')[0] : null
    if (!ref) { loose.push(w); continue }
    const id = rows.get(ref)?.change ?? ref
    own.set(id, [...(own.get(id) ?? []), w])
  }
  const changes = [...own].map(([id, lines]) => {
    const row = rows.get(id), tried = lines.find(w => w.text.startsWith('try and accept: '))
    const decisions = lines.filter(w => w.text.startsWith('decide: ')).length
    return {
      id, milestone: row ? row.milestone ?? null : under.get(id) ?? null,
      title: row?.title ?? (tried ? tried.text.replace(OWN, '').replace(/ \[.*$/, '') : id),
      unfinished: !tried && !!row && row.status !== 'delivered',
      decisions, lines: [...lines.filter(w => w !== tried), ...(tried ? [tried] : [])],
    }
  })
  const order = id => (id === null ? Infinity : (i => (i < 0 ? 1e6 : i))((b.milestones ?? []).findIndex(m => m.id === id)))
  const groups = [...new Set([...held.map(g => g.ref ?? null), ...changes.map(c => c.milestone)])].sort((x, y) => order(x) - order(y)).map(id => {
    const g = held.find(x => (x.ref ?? null) === id)
    const mine = changes.filter(c => c.milestone === id).sort((x, y) => y.decisions - x.decisions)
    return {
      id, title: id === null ? null : (b.milestones ?? []).find(m => m.id === id)?.title ?? g?.text.replace(/ \[.*$/, '') ?? id,
      n: Math.max(mine.length, g ? (g.count ?? 1) + new Set(flat(g.under).map(u => u.ref?.split('#')[0])).size : 0),
      decisions: mine.reduce((n, c) => n + c.decisions, 0),
      button: g ? { kind: g.kind, text: g.text, ref: g.ref ?? null, count: g.count } : null,
      changes: mine.map(({ milestone, ...c }) => c),
    }
  })
  const first = [...items.values()].filter(w => w.stops || w.kind === 'answer').sort((x, y) => !!y.stops - !!x.stops)
  const also = new Map()
  for (const w of loose) if (!first.includes(w)) {   // what goes first is already in view, whole
    const k = w.kind === 'accept' ? (/milestone/.test(w.text) ? 'milestone' : 'other') : ['answer', 'step', 'merge', 'must', 'request', 'assumed', 'proposed', 'dependencies', 'order', 'risk'].includes(w.kind) ? w.kind : 'other'
    const n = ['must', 'request', 'assumed', 'proposed', 'dependencies', 'order'].includes(k) ? Number(/^\d+/.exec(w.text)?.[0] ?? 1) : 1
    also.set(k, (also.get(k) ?? 0) + n)
  }
  const total = groups.reduce((n, g) => n + g.n, 0)
  return {
    changes: total, things: total + loose.length, groups, first, others: loose.filter(w => !first.includes(w)), also: [...also].map(([k, n]) => ({ k, n })),
    keys: [...[...items.values()], ...held].map(w => `${w.kind}:${w.ref ?? w.text}`),
  }
}
// With more than FOLD_AT things (changes, and lines of no change) the changes fold behind one button; with FOLD_AT or fewer nothing is folded.
export const isLong = waits => waits.things > FOLD_AT
// Unfolded, and which changes are open, stay as the owner left them until something new waits: a line whose key the last reading did not have folds all again.
export const foldOf = (was, waits) => {
  const same = !!was && waits.keys.every(k => was.keys.includes(k))
  return { open: same && was.open, opened: same ? was.opened : [], keys: waits.keys }
}
export const alsoText = (waits, l) => (waits.also.length ? `${TEXT[l].also}${waits.also.map(a => `${a.n} ${TEXT[l].named[a.k](a.n)}`).join(' · ')}` : '')

// The panel's own words, English by default and Spanish when the person set it (`buddy tools language es`). A hito is a milestone, a change may be
// cut into pieces, and a piece or a change is built task by task (R241). Anything else, or no language set, is English.
export const lang = code => (code === 'es' ? 'es' : 'en')
// The open milestone's bar (R285) and its line (show-three-stages-from-records): the board's four stages of its changes (`stages` of each milestone), each in the
// colour of the board page's group it matches (done, your turn, in progress, to define). A board from an older Buddy program has no stages: its groups stand for them,
// and with no groups its accepted changes are done and the rest in specification.
export const GROUPS = ['done', 'owner', 'agent', 'define']
export const stagesOf = m => m.stages ?? (g => ({ spec: g.define, dev: g.agent, built: g.owner, done: g.done, total: m.changes.total }))(m.groups ?? { done: m.changes.accepted, owner: 0, agent: 0, define: m.changes.total - m.changes.accepted })
export const groupsOf = m => (s => ({ done: s.done, owner: s.built, agent: s.dev, define: s.spec }))(stagesOf(m))
// STAGE_WORDS is a copy of that in core/src/board.mjs: core/test/stages.test.mjs fails when the two differ.
export const STAGE_WORDS = { en: { spec: 'in specification', dev: 'in development', built: 'built, not accepted', done: 'in verification or done', of: 'of' }, es: { spec: 'en especificación', dev: 'en desarrollo', built: 'construidos sin aceptar', done: 'en verificación o hechos', of: 'de' } }
export const TEXT = {
  en: {
    waits: 'Waiting for you', nothingWaits: 'Nothing is waiting for you.', now: 'Now', idle: 'Nothing is being built.', discovering: n => `Discovering the product: stage ${n} of 3 (${['research and brief', 'flows and wireframes', 'prototype and its test'][n - 1]})`, next: 'Next', queue: 'Nothing queued.',
    milestone: 'Milestone', change: 'Change', reading: 'Reading the board…', opened: 'Buddy panel opened.',
    headline: n => (n === 1 ? '1 change waits for you' : `${n} changes wait for you`), changesN: n => (n === 1 ? '1 change' : `${n} changes`), decisionsN: n => (n === 1 ? '1 decision' : `${n} decisions`),
    inside: n => (n === 1 ? 'with 1 decision inside' : `with ${n} decisions inside`), unfinished: 'not finished yet', loose: 'Changes of no milestone', also: 'Also: ', see: 'Open', hide: 'Close',
    built: n => (n === 1 ? 'Its change is built; you have yet to accept it' : `Its ${n} changes are built; you have yet to accept them`), all: (n, where) => (n === 1 ? `Its change is ${where}` : `Its ${n} changes are ${where}`), mixed: n => `Of its ${n} changes: `, noChanges: 'No changes yet',
    idleQueue: 'Nothing is being built and nothing is queued.', idleFull: (n, limit) => `Nothing is being built: ${n === 1 ? '1 change waits' : `${n} changes wait`} to be tried and the limit is ${limit}`,
    numbers: 'See rework and times', numbersHide: 'Hide rework and times', rework: 'Rework', checks: 'Check time', whole: 'The whole milestone', unmeasured: 'Checks not measured', notMeasured: 'not measured', unclassified: 'QA problems not classified',
    stale: 'I could not update it now, I will try again',
    named: { answer: n => (n === 1 ? 'question' : 'questions'), step: n => (n === 1 ? 'approval' : 'approvals'), merge: n => (n === 1 ? 'branch to merge' : 'branches to merge'), milestone: n => (n === 1 ? 'milestone to accept' : 'milestones to accept'), must: n => (n === 1 ? 'Must request without a destination' : 'Must requests without a destination'), request: n => (n === 1 ? 'request without a destination' : 'requests without a destination'), assumed: n => (n === 1 ? 'assumption not confirmed' : 'assumptions not confirmed'), proposed: n => (n === 1 ? 'priority to confirm' : 'priorities to confirm'), dependencies: n => (n === 1 ? 'dependency to confirm' : 'dependencies to confirm'), order: n => (n === 1 ? 'warning on the order of your requests' : 'warnings on the order of your requests'), risk: () => 'risk appetite not confirmed', other: n => (n === 1 ? 'other thing' : 'other things') },
    piece: (n, t) => `Piece ${n} of ${t} of the change `, tasks: (d, t) => (d === t ? 'all tasks done; the review is left' : `${d} of ${t} tasks done`),
    status: { refining: 'being defined', ready: 'ready', building: 'being built', blocked: 'blocked', delivered: 'delivered', rework: 'in rework', waits: 'waits for your go-ahead' },
    act: { group: 'Review the milestone', groupNone: 'Review the changes', milestone: 'Accept the milestone', decide: 'Decide', accept: 'Try and accept', answer: 'Answer', merge: 'Merge', other: 'Look at it' }, refresh: 'Refresh', page: 'Open the full board', check: 'Check for new versions', time: 'en',
    noBuddy: 'This project has no Buddy (there is no docs/buddy).', noProgram: "I did not find Buddy's program: install his plugin (claude plugin install buddy@buddy) or open Buddy's project.",
    noAnswer: 'The board did not answer; I will try again.', noPage: 'I could not open the board.',
    unfold: 'See change by change', fold: 'Hide',
    request: {
      milestone: r => `I want to accept the milestone ${r}`, decide: r => `I want to decide about ${r}`, group: r => `I want to review the changes of the milestone ${r}`, groupNone: 'Show me the changes waiting for my acceptance',
      accept: r => `Show me the summary to accept ${r}`, answer: r => `I want to answer the question ${r}`, merge: r => `What is needed to merge the branch ${r}?`, other: r => `What do you need from me about ${r}?`,
    },
  },
  es: {
    waits: 'Espera por ti', nothingWaits: 'Nada espera por ti.', now: 'Ahora', idle: 'Nadie está construyendo.', discovering: n => `Descubriendo el producto: etapa ${n} de 3 (${['investigación y brief', 'flujos y wireframes', 'prototipo y su prueba'][n - 1]})`, next: 'Sigue', queue: 'No hay nada en cola.',
    milestone: 'Hito', change: 'Cambio', reading: 'Leyendo el tablero…', opened: 'Panel de Buddy abierto.',
    headline: n => (n === 1 ? '1 cambio espera por ti' : `${n} cambios esperan por ti`), changesN: n => (n === 1 ? '1 cambio' : `${n} cambios`), decisionsN: n => (n === 1 ? '1 decisión' : `${n} decisiones`),
    inside: n => (n === 1 ? 'con 1 decisión dentro' : `con ${n} decisiones dentro`), unfinished: 'aún sin terminar', loose: 'Cambios sin hito', also: 'Además: ', see: 'Ver', hide: 'Cerrar',
    built: n => (n === 1 ? 'El cambio está construido; falta que lo aceptes' : `Los ${n} cambios están construidos; falta que los aceptes`), all: (n, where) => (n === 1 ? `Su cambio está ${where}` : `Sus ${n} cambios están ${where}`), mixed: n => `De sus ${n} cambios: `, noChanges: 'Aún sin cambios',
    idleQueue: 'Nadie está construyendo y no hay nada en cola.', idleFull: (n, limit) => `Nadie está construyendo: ${n === 1 ? '1 cambio espera que lo pruebes' : `${n} cambios esperan que los pruebes`} y el límite es ${limit}`,
    numbers: 'Ver retrabajo y tiempos', numbersHide: 'Ocultar retrabajo y tiempos', rework: 'Retrabajo', checks: 'Tiempo de las comprobaciones', whole: 'Todo el hito', unmeasured: 'Comprobaciones sin medir', notMeasured: 'sin medir', unclassified: 'Problemas de QA sin clasificar',
    stale: 'No pude actualizar ahora; lo intentaré de nuevo',
    named: { answer: n => (n === 1 ? 'pregunta' : 'preguntas'), step: n => (n === 1 ? 'aprobación' : 'aprobaciones'), merge: n => (n === 1 ? 'rama por integrar' : 'ramas por integrar'), milestone: n => (n === 1 ? 'hito por aceptar' : 'hitos por aceptar'), must: n => (n === 1 ? 'pedido Must sin destino' : 'pedidos Must sin destino'), request: n => (n === 1 ? 'pedido sin destino' : 'pedidos sin destino'), assumed: n => (n === 1 ? 'suposición sin confirmar' : 'suposiciones sin confirmar'), proposed: n => (n === 1 ? 'prioridad por confirmar' : 'prioridades por confirmar'), dependencies: n => (n === 1 ? 'dependencia por confirmar' : 'dependencias por confirmar'), order: n => (n === 1 ? 'aviso sobre el orden de tus pedidos' : 'avisos sobre el orden de tus pedidos'), risk: () => 'apetito de riesgo sin confirmar', other: n => (n === 1 ? 'otra cosa' : 'otras cosas') },
    piece: (n, t) => `Pieza ${n} de ${t} del cambio `, tasks: (d, t) => (d === t ? 'todas las tareas hechas; falta la revisión' : `${d} de ${t} tareas hechas`),
    status: { refining: 'por definir', ready: 'lista', building: 'en construcción', blocked: 'bloqueada', delivered: 'entregada', rework: 'en retrabajo', waits: 'espera tu visto bueno' },
    act: { group: 'Revisar el hito', groupNone: 'Revisar los cambios', milestone: 'Aceptar el hito', decide: 'Decidir', accept: 'Probar y aceptar', answer: 'Responder', merge: 'Integrar', other: 'Verlo' }, refresh: 'Actualizar', page: 'Abrir el tablero completo', check: 'Buscar versiones nuevas', time: 'es',
    noBuddy: 'Este proyecto no tiene Buddy (no hay docs/buddy).', noProgram: 'No encontré el programa de Buddy: instala su plugin (claude plugin install buddy@buddy) o abre el proyecto de Buddy.',
    noAnswer: 'El tablero no respondió; lo intentaré de nuevo.', noPage: 'No pude abrir el tablero.',
    unfold: 'Ver cambio por cambio', fold: 'Ocultar',
    request: {
      milestone: r => `Quiero aceptar el hito ${r}`, decide: r => `Quiero decidir sobre ${r}`, group: r => `Quiero revisar los cambios del hito ${r}`, groupNone: 'Muéstrame los cambios que esperan mi aceptación',
      accept: r => `Muéstrame el resumen para aceptar ${r}`, answer: r => `Quiero responder la pregunta ${r}`, merge: r => `¿Qué hace falta para integrar la rama ${r}?`, other: r => `¿Qué necesitas de mí sobre ${r}?`,
    },
  },
}
// Where the open milestone stands, in one sentence that names no stage without a change (order-panel-by-what-waits).
export const milestoneText = (s, l = 'en') => {
  const w = TEXT[l], words = STAGE_WORDS[l], has = ['spec', 'dev', 'built', 'done'].filter(k => s[k])
  if (!s.total || !has.length) return w.noChanges
  if (has.length === 1 && s[has[0]] === s.total) return has[0] === 'built' ? w.built(s.total) : w.all(s.total, words[has[0]])
  return w.mixed(s.total) + has.map(k => `${s[k]} ${words[k]}`).join(' · ')
}
// The open milestone's rework (show-rework-as-cost) and the time of its checks (measure-check-times) as rows of one name and one figure, the slowest change first.
// The split by part of a check and by machine stays on the full board and the digest. REWORK_WORDS is a copy of that in core/src/board.mjs: core/test/rework.test.mjs
// fails when the two differ.
export const REWORK_WORDS = { en: { head: 'rework', built: 'changes built', after_delivery: 'sent back after delivery', to_definition: 'sent back to definition while built', rounds: 'review rounds after the first', fixes: 'fixes of something accepted', qa: 'QA problems breaking a written rule', of: 'of', unclassified: 'not classified', partial: 'partial: history missing for' },
  es: { head: 'retrabajo', built: 'cambios construidos', after_delivery: 'devueltos tras la entrega', to_definition: 'devueltos a definición en construcción', rounds: 'rondas de revisión tras la primera', fixes: 'correcciones de algo aceptado', qa: 'problemas de QA que rompen una regla escrita', of: 'de', unclassified: 'sin clasificar', partial: 'parcial: falta la historia de' } }
const cap = s => s[0].toUpperCase() + s.slice(1)
const minutesOf = t => (t.machines?.length ? Math.round(t.machines.reduce((n, m) => n + m.minutes, 0) * 10) / 10 : null)
export function numbersOf(b, m, l) {
  const w = TEXT[l], words = REWORK_WORDS[l], r = m?.rework, rework = [], checks = []
  if (r?.built || r?.fixes) {
    const q = r.qa ?? {}, n = (q.breaks || 0) + (q.unwritten || 0) + (q.unclassified || 0)
    for (const k of ['built', 'after_delivery', 'to_definition', 'rounds', 'fixes']) rework.push([cap(words[k]), String(r[k])])
    if (n) rework.push([words.qa.replace(/^p/, 'P'), `${q.breaks} ${words.of} ${n}`])
    if (q.unclassified) rework.push([w.unclassified, String(q.unclassified)])
    if (r.partial) rework.push([cap(words.partial), `${r.partial} ${words.of} ${r.built}`])
  }
  if (m?.check_times) {
    const figure = n => (n === null ? w.notMeasured : `${n} min`)
    const changes = (b.slices ?? []).filter(x => x.milestone === m.id && !x.change && !['accepted', 'abandoned'].includes(x.status) && x.check_times).map(x => [x.title, minutesOf(x.check_times)])
    checks.push(...changes.sort((x, y) => (y[1] ?? -1) - (x[1] ?? -1)).map(([name, n]) => [name, figure(n)]), [w.whole, figure(minutesOf(m.check_times))])
    if (m.check_times.not_measured) checks.push([w.unmeasured, String(m.check_times.not_measured)])
  }
  return rework.length || checks.length ? { rework, checks } : null
}
// The Buddy whose board this is and whether there is a newer one, from the board's `version` ('' from an older Buddy, which does not say it).
const VERSION_WORDS = { en: { looking: 'looking for new versions', newer: v => `new version ${v}`, ok: t => `up to date (checked ${t})`, failed: 'could not check for new versions' }, es: { looking: 'buscando versiones nuevas', newer: v => `hay una versión nueva: ${v}`, ok: t => `al día (revisado: ${t})`, failed: 'no pude revisar si hay versiones nuevas' } }
const SEM = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?/
const isNewer = (a, b) => {
  const x = SEM.exec(a ?? ''), y = SEM.exec(b ?? ''); if (!x || !y) return false
  for (let i = 1; i <= 3; i++) if (+x[i] !== +y[i]) return +x[i] > +y[i]
  if (!x[4] || !y[4]) return !!y[4] && !x[4]
  const p = x[4].split('.'), q = y[4].split('.')
  for (let i = 0; i < Math.max(p.length, q.length); i++) {
    if (p[i] === undefined || q[i] === undefined) return q[i] === undefined
    const np = /^\d+$/.test(p[i]), nq = /^\d+$/.test(q[i])
    if (np && nq) { if (+p[i] !== +q[i]) return +p[i] > +q[i] } else if (np !== nq) return !np
    else if (p[i] !== q[i]) return p[i] > q[i]
  }
  return false
}
export const versionLine = (b, l) => { const v = b?.version, w = VERSION_WORDS[l]; if (!v?.running) return ''
  // While a check is under way (`checking`) it says so, in place of what the last one said; a board never checked has no `checked` time.
  return [`Buddy ${v.running}`, v.newer ? w.newer(v.latest) : v.failed || v.checking || !v.checked ? '' : w.ok(when(v.checked, l)), v.checking ? w.looking : v.failed ? w.failed : ''].filter(Boolean).join(' · ') }
// The panel's own installed version and whether a newer `panel-vX.Y.Z` tag exists, from the board's `version.panel_latest`. An older Buddy without `panel_latest` shows only the installed version.
export const panelVersionLine = (b, running, l) => { if (!running) return ''; const v = b?.version, w = VERSION_WORDS[l]; if (!v || !('panel_latest' in v)) return `Panel ${running}`
  const latest = v.panel_latest ? String(v.panel_latest).replace(/^v/, '') : null, newer = isNewer(latest, running)
  return [`Panel ${running}`, newer ? w.newer(latest) : !latest || v.failed || v.checking || !v.checked ? '' : w.ok(when(v.checked, l)), v.checking ? w.looking : v.failed ? w.failed : ''].filter(Boolean).join(' · ') }
// The library this project follows, from the board's `follows`: that a newer version exists when one is known; then that a check is under way, that the last one
// got no answer, or when its versions were last checked; never "up to date", which Buddy cannot know.
const when = (t, l) => new Date(t).toLocaleString(l, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const LIBRARY_WORDS = { en: { looking: 'looking for new versions', head: 'This project follows the library', newer: v => `${v} exists`, checked: t => `versions checked ${t}`, failed: 'could not check its versions' }, es: { looking: 'buscando versiones nuevas', head: 'Este proyecto sigue la biblioteca', newer: v => `existe la ${v}`, checked: t => `versiones revisadas: ${t}`, failed: 'no pude revisar sus versiones' } }
export const libraryLine = (b, l) => { const f = b?.follows, w = LIBRARY_WORDS[l]; if (!f?.version) return ''
  return [`${w.head} ${f.name} ${f.version}`, f.newer ? w.newer(f.newer) : '', f.checking ? w.looking : f.failed ? w.failed : f.checked ? w.checked(when(f.checked, l)) : ''].filter(Boolean).join(' · ') }
// The delivered changes that wait to be tried, against the project's limit (try-while-buddy-builds), from the board's `untried`. UNTRIED_WORDS and untriedText
// are a copy of those in core/src/board.mjs: core/test/trywhilebuilding.test.mjs fails when the two differ.
export const UNTRIED_WORDS = { en: { head: 'Delivered changes waiting to be tried', of: 'of', full: 'at the limit' }, es: { head: 'Cambios entregados que esperan ser probados', of: 'de', full: 'en el límite' } }
export const untriedText = (u, l = 'en') => { const w = UNTRIED_WORDS[l] ?? UNTRIED_WORDS.en; return `${w.head}: ${u.count} ${w.of} ${u.limit}${u.count >= u.limit ? ` · ${w.full}` : ''}` }
export const untriedOf = b => (b?.untried?.count ? { count: b.untried.count, limit: b.untried.limit } : null)
// With nothing being built and nothing queued, one line for both (order-panel-by-what-waits): and why, when the limit of changes to try is reached.
export const idleText = (u, l) => (u && u.count >= u.limit ? TEXT[l].idleFull(u.count, u.limit) : TEXT[l].idleQueue)
