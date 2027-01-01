// What waits for the owner is composed in English by Buddy's program (`buddy board --json`: `view`, else `waiting`); the panel shows it in
// Spanish with the same table as the board's page (`ES` in core/src/board.mjs). The panel cannot import from core (it is installed apart),
// so this is a copy, and core/test/panelwords.test.mjs fails when the two differ: change both together.
const n1 = (n, one, many) => (n === '1' ? one : many)
export const ES = [[/^try and accept: /, 'prueba y acepta: '], [/^decide: /, 'decide: '], [/^accept the milestone: /, 'acepta el hito: '], [/^answer: /, 'responde: '], [/^answer \(it stops the work\): /, 'responde (detiene el trabajo): '], [/^stops the work: /, 'detiene el trabajo: '],
  [/: the work stopped after several reviews and needs your decision$/, ': el trabajo se detuvo tras varias revisiones y necesita tu decisión'],
  [/^merge branch (.+) into (.+): (\d+) slices? accepted$/, (_, br, tr, n) => `integra la rama ${br} en ${tr}: ${n} ${n1(n, 'cambio aceptado', 'cambios aceptados')}`],
  [/: (\d+) changes wait for your acceptance \(see each and answer: /, ': $1 cambios esperan tu aceptación (míralos y responde: '],
  [/^Outside any milestone: (\d+) changes wait for your acceptance \(see them: /, 'Sin hito: $1 cambios esperan tu aceptación (míralos: '],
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
export const shown = (text, code) => (code === 'es' ? es(text) : text)
  .replace(/\s*\([^()]*\bbuddy [^()]*\)/g, '')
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
// A long list of what waits is folded behind one line (fold-waiting-list-in-panel): past FOLD_AT things the panel says how many wait and of which kind, and
// unfolded it shows them grouped by kind, in KINDS' order. A line's kind follows its act; a step's record waits for an approval.
// Each change counts as one thing (count-milestone-changes-in-panel-fold): a group line counts the changes the board says wait in it (its `count`, data and never
// its words: show-three-stages-from-records, A2), and each line under it counts too (the board puts there the changes of that group that need more than an acceptance, not counted in its number).
export const FOLD_AT = 3
export const KINDS = ['accept', 'decide', 'answer', 'merge', 'step', 'other']
export const kindOf = w => (w.kind === 'step' ? 'step' : ({ group: 'accept', groupNone: 'accept', milestone: 'accept' })[actOf(w)] ?? actOf(w))
const isGroup = w => ['group', 'groupNone'].includes(actOf(w))
export const countOf = w => (isGroup(w) ? w.count ?? 1 : 1) + (w.under ?? []).reduce((s, u) => s + countOf(u), 0)
const total = ws => ws.reduce((s, w) => s + countOf(w), 0)
// A line that stops the work (the board says so in its words) keeps its group first, folded away by kind or not (show-what-waits-once).
const stops = w => /^(answer \(it stops the work\): |stops the work: |decide: .*: the work stopped after several reviews)/.test(w.text) || (w.under ?? []).some(stops)
export const byKind = ws => KINDS.map(k => ({ kind: k, lines: ws.filter(w => kindOf(w) === k) })).filter(g => g.lines.length).map(g => ({ ...g, n: total(g.lines) }))
  .sort((a, b) => b.lines.some(stops) - a.lines.some(stops))
export const isLong = ws => total(ws) > FOLD_AT
// Folded, a group's own button stays under the summary line (the review of the milestone, where each change is seen and answered); its changes' buttons wait for the unfold.
export const heldOf = ws => ws.filter(isGroup)
// Folded or unfolded stays as the owner left it until something new waits: a line whose key the last reading did not have folds the list again.
const keys = ws => ws.flatMap(w => [`${w.kind}:${w.ref ?? w.text}`, ...keys(w.under ?? [])])
export const foldOf = (was, ws) => ({ open: !!was?.open && keys(ws).every(k => was.keys.includes(k)), keys: keys(ws) })
// The folded line ("5 wait for you: 3 to accept, 1 question, 1 approval") and the heading of each kind's group ("Questions (2)"), in the person's language.
export const summaryOf = (ws, l) => TEXT[l].folded(total(ws), byKind(ws).map(g => `${g.n} ${TEXT[l].kinds[g.kind](g.n)}`).join(', '))
export const headOf = (g, l) => (s => `${s[0].toUpperCase()}${s.slice(1)} (${g.n})`)(TEXT[l].kinds[g.kind](g.n))

// The panel's own words, English by default and Spanish when the person set it (`buddy tools language es`). A hito is a milestone, a change may be
// cut into pieces, and a piece or a change is built task by task (R241). Anything else, or no language set, is English.
export const lang = code => (code === 'es' ? 'es' : 'en')
// The open milestone's bar (R285) and its line (show-three-stages-from-records): the board's four stages of its changes (`stages` of each milestone), each in the
// colour of the board page's group it matches (done, your turn, in progress, to define). A board from an older Buddy program has no stages: its groups stand for them,
// and with no groups its accepted changes are done and the rest in specification.
export const GROUPS = ['done', 'owner', 'agent', 'define']
export const stagesOf = m => m.stages ?? (g => ({ spec: g.define, dev: g.agent, built: g.owner, done: g.done, total: m.changes.total }))(m.groups ?? { done: m.changes.accepted, owner: 0, agent: 0, define: m.changes.total - m.changes.accepted })
export const groupsOf = m => (s => ({ done: s.done, owner: s.built, agent: s.dev, define: s.spec }))(stagesOf(m))
// STAGE_WORDS and stagesText are a copy of those in core/src/board.mjs: core/test/stages.test.mjs fails when the two differ.
export const STAGE_WORDS = { en: { spec: 'in specification', dev: 'in development', built: 'built, not accepted', done: 'in verification or done', of: 'of' }, es: { spec: 'en especificación', dev: 'en desarrollo', built: 'construidos sin aceptar', done: 'en verificación o hechos', of: 'de' } }
export const stagesText = (s, l = 'en') => { const w = STAGE_WORDS[l] ?? STAGE_WORDS.en; return ['spec', 'dev', 'built', 'done'].map(k => `${s[k]} ${w.of} ${s.total} ${w[k]}`).join(' · ') }
export const TEXT = {
  en: {
    waits: 'Waiting for you', nothingWaits: 'Nothing is waiting for you.', now: 'Now', idle: 'Nothing is being built.', discovering: n => `Discovering the product: stage ${n} of 3 (${['research and brief', 'flows and wireframes', 'prototype and its test'][n - 1]})`, next: 'Next', queue: 'Nothing queued.',
    milestone: 'Milestone', change: 'Change', reading: 'Reading the board…', opened: 'Buddy panel opened.',
    piece: (n, t) => `Piece ${n} of ${t} of the change `, tasks: (d, t) => (d === t ? 'all tasks done; the review is left' : `${d} of ${t} tasks done`), progress: s => (s.total ? stagesText(s, 'en') : 'no changes yet'),
    status: { refining: 'being defined', ready: 'ready', building: 'being built', blocked: 'blocked', delivered: 'delivered', rework: 'in rework', waits: 'waits for your go-ahead' },
    act: { group: 'Review the milestone', groupNone: 'Review the changes', milestone: 'Accept the milestone', decide: 'Decide', accept: 'Try and accept', answer: 'Answer', merge: 'Merge', other: 'Look at it' }, refresh: 'Refresh', page: 'Open the full board', check: 'Check for new versions', time: 'en',
    noBuddy: 'This project has no Buddy (there is no docs/buddy).', noProgram: "I did not find Buddy's program: install his plugin (claude plugin install buddy@buddy) or open Buddy's project.",
    noAnswer: m => `The board did not answer: ${m}`, noPage: 'I could not open the board.',
    kinds: { accept: () => 'to accept', decide: () => 'to decide', answer: n => (n === 1 ? 'question' : 'questions'), merge: () => 'to merge', step: n => (n === 1 ? 'approval' : 'approvals'), other: () => 'to look at' },
    folded: (n, parts) => `${n} wait for you: ${parts}`, unfold: 'Show all', fold: 'Hide',
    request: {
      milestone: r => `I want to accept the milestone ${r}`, decide: r => `I want to decide about ${r}`, group: r => `I want to review the changes of the milestone ${r}`, groupNone: 'Show me the changes waiting for my acceptance',
      accept: r => `Show me the summary to accept ${r}`, answer: r => `I want to answer the question ${r}`, merge: r => `What is needed to merge the branch ${r}?`, other: r => `What do you need from me about ${r}?`,
    },
  },
  es: {
    waits: 'Espera por ti', nothingWaits: 'Nada espera por ti.', now: 'Ahora', idle: 'Nadie está construyendo.', discovering: n => `Descubriendo el producto: etapa ${n} de 3 (${['investigación y brief', 'flujos y wireframes', 'prototipo y su prueba'][n - 1]})`, next: 'Sigue', queue: 'No hay nada en cola.',
    milestone: 'Hito', change: 'Cambio', reading: 'Leyendo el tablero…', opened: 'Panel de Buddy abierto.',
    piece: (n, t) => `Pieza ${n} de ${t} del cambio `, tasks: (d, t) => (d === t ? 'todas las tareas hechas; falta la revisión' : `${d} de ${t} tareas hechas`), progress: s => (s.total ? stagesText(s, 'es') : 'aún sin cambios'),
    status: { refining: 'por definir', ready: 'lista', building: 'en construcción', blocked: 'bloqueada', delivered: 'entregada', rework: 'en retrabajo', waits: 'espera tu visto bueno' },
    act: { group: 'Revisar el hito', groupNone: 'Revisar los cambios', milestone: 'Aceptar el hito', decide: 'Decidir', accept: 'Probar y aceptar', answer: 'Responder', merge: 'Integrar', other: 'Verlo' }, refresh: 'Actualizar', page: 'Abrir el tablero completo', check: 'Buscar versiones nuevas', time: 'es',
    noBuddy: 'Este proyecto no tiene Buddy (no hay docs/buddy).', noProgram: 'No encontré el programa de Buddy: instala su plugin (claude plugin install buddy@buddy) o abre el proyecto de Buddy.',
    noAnswer: m => `El tablero no respondió: ${m}`, noPage: 'No pude abrir el tablero.',
    kinds: { accept: () => 'por aceptar', decide: () => 'por decidir', answer: n => (n === 1 ? 'pregunta' : 'preguntas'), merge: () => 'por integrar', step: n => (n === 1 ? 'aprobación' : 'aprobaciones'), other: () => 'por ver' },
    folded: (n, parts) => `${n} esperan por ti: ${parts}`, unfold: 'Ver todo', fold: 'Ocultar',
    request: {
      milestone: r => `Quiero aceptar el hito ${r}`, decide: r => `Quiero decidir sobre ${r}`, group: r => `Quiero revisar los cambios del hito ${r}`, groupNone: 'Muéstrame los cambios que esperan mi aceptación',
      accept: r => `Muéstrame el resumen para aceptar ${r}`, answer: r => `Quiero responder la pregunta ${r}`, merge: r => `¿Qué hace falta para integrar la rama ${r}?`, other: r => `¿Qué necesitas de mí sobre ${r}?`,
    },
  },
}
// Where the time of the open milestone's checks went (measure-check-times), worded from the numbers the board computed (`check_times`), never from its English text.
// TIME_WORDS and checksText are a copy of TIME_WORDS and checkTimesText in core/src/evidence.mjs: core/test/checktimes.test.mjs fails when the two differ.
export const TIME_WORDS = {
  en: { head: 'check time', waited: 'waited', validate: 'tests', rerun: 'tests rerun', scan: 'scan', reviewer: 'reviewer', rest: 'the rest', total: 'total', reused: 'reused', of: (k, n) => ` in ${k} of ${n} checks`, checks: n => `${n} check${n === 1 ? '' : 's'}`, none: n => `${n} check${n === 1 ? '' : 's'} not measured` },
  es: { head: 'tiempo de las comprobaciones', waited: 'espera', validate: 'pruebas', rerun: 'repetición de pruebas', scan: 'escaneo', reviewer: 'revisor', rest: 'el resto', total: 'total', reused: 'reutilizado de una comprobación anterior', of: (k, n) => ` en ${k} de ${n} comprobaciones`, checks: n => `${n} ${n === 1 ? 'comprobación' : 'comprobaciones'}`, none: n => `${n} ${n === 1 ? 'comprobación' : 'comprobaciones'} sin medir` },
}
export const checksText = (t, l = 'en') => { const w = TIME_WORDS[l] ?? TIME_WORDS.en; return [...t.machines.map(m => `${m.parts.map(p => `${w[p.part]} ${p.minutes} min${p.reused ? ` (${w.reused}${m.checks > 1 ? w.of(p.reused, m.checks) : ''})` : ''}`).join(', ')}, ${w.total} ${m.minutes} min, ${m.machine}${m.checks > 1 ? `, ${w.checks(m.checks)}` : ''}`),
  ...(t.not_measured ? [w.none(t.not_measured)] : [])].join('; ') }
// One short line per open change of the open milestone that was checked: its title and where its checks' time went, the board text's own line (`check time:` under the change).
export const changeChecksOf = (b, m, l) => (b.slices ?? []).filter(r => r.milestone === m.id && !r.change && !['accepted', 'abandoned'].includes(r.status) && r.check_times).map(r => `${r.title}: ${checksText(r.check_times, l)}`)
export const checksLine = (m, l) => (m?.check_times ? (h => `${h[0].toUpperCase()}${h.slice(1)}: ${checksText(m.check_times, l)}`)(TIME_WORDS[l].head) : '')
// The open milestone's rework (show-rework-as-cost), worded from the board's counts (`rework`). REWORK_WORDS and reworkText are a copy of those in core/src/board.mjs:
// core/test/rework.test.mjs fails when the two differ.
export const REWORK_WORDS = { en: { head: 'rework', built: 'changes built', after_delivery: 'sent back after delivery', to_definition: 'sent back to definition while built', rounds: 'review rounds after the first', fixes: 'fixes of something accepted', qa: 'QA problems breaking a written rule', of: 'of', unclassified: 'not classified', partial: 'partial: history missing for' },
  es: { head: 'retrabajo', built: 'cambios construidos', after_delivery: 'devueltos tras la entrega', to_definition: 'devueltos a definición en construcción', rounds: 'rondas de revisión tras la primera', fixes: 'correcciones de algo aceptado', qa: 'problemas de QA que rompen una regla escrita', of: 'de', unclassified: 'sin clasificar', partial: 'parcial: falta la historia de' } }
export const reworkText = (r, l = 'en') => { const w = REWORK_WORDS[l] ?? REWORK_WORDS.en; const q = r.qa ?? {}; const n = (q.breaks || 0) + (q.unwritten || 0) + (q.unclassified || 0)
  return [...['built', 'after_delivery', 'to_definition', 'rounds', 'fixes'].map(k => `${w[k]} ${r[k]}`), ...(n ? [`${w.qa} ${q.breaks} ${w.of} ${n}${q.unclassified ? `, ${q.unclassified} ${w.unclassified}` : ''}`] : []), ...(r.partial ? [`${w.partial} ${r.partial} ${w.of} ${r.built}`] : [])].join(' · ') }
// The Buddy whose board this is and whether there is a newer one, from the board's `version` ('' from an older Buddy, which does not say it).
const VERSION_WORDS = { en: { looking: 'looking for new versions', newer: v => `new version ${v}`, ok: t => `up to date (checked ${t})`, failed: 'could not check for new versions' }, es: { looking: 'buscando versiones nuevas', newer: v => `hay una versión nueva: ${v}`, ok: t => `al día (revisado: ${t})`, failed: 'no pude revisar si hay versiones nuevas' } }
export const versionLine = (b, l) => { const v = b?.version, w = VERSION_WORDS[l]; if (!v?.running) return ''
  // While a check is under way (`checking`) it says so, in place of what the last one said; a board never checked has no `checked` time.
  return [`Buddy ${v.running}`, v.newer ? w.newer(v.latest) : v.failed || v.checking || !v.checked ? '' : w.ok(when(v.checked, l)), v.checking ? w.looking : v.failed ? w.failed : ''].filter(Boolean).join(' · ') }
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
export const untriedLine = (b, l) => (b?.untried?.count ? untriedText(b.untried, l) : '')
export const reworkLine = (m, l) => (m?.rework?.built || m?.rework?.fixes ? (h => `${h[0].toUpperCase()}${h.slice(1)}: ${reworkText(m.rework, l)}`)(REWORK_WORDS[l].head) : '')
