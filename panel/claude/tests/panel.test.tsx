import { expect, mock, test } from 'claude-code/testing'

const PANE = {
  plugin: 'buddy-panel',
  component: 'Pane',
  requestId: 'buddy-panel',
  props: { title: 'Buddy', isFocused: false, bodyColumns: 50, placement: 'dock', scroll: { offset: 0, bodyRows: 30 }, view: {} },
} as const

const BOARD = {
  now: '2026-11-22T23:08:24Z',
  current: [{ id: 'shape', title: 'Tests are classified', change: 'board', step: { n: 2, total: 4, text: 'Measure the slow files' } }],
  slices: [
    { id: 'board', title: 'The board refreshes itself', change: null, rank: 1 },
    { id: 'shape', title: 'Tests are classified', change: 'board', rank: 2, steps: { done: 1, total: 4 } },
    { id: 'later', title: 'Later piece', change: 'board', rank: 3 },
    { id: 'drop-a-voided-step', title: 'Drop a step', change: null, milestone: null, status: 'delivered' },
    { id: 'live-board', title: 'Live board', change: null, milestone: 'v0-5-0', status: 'delivered' },
  ],
  next: { id: 'report-work-mix', title: 'See how the work is split', status: 'refining', milestone: 'v0-5-0', waits_for: [] },
  milestones: [
    { id: 'v0-4-0', title: 'Version 0.4.0', status: 'accepted', changes: { accepted: 28, total: 28 } },
    { id: 'v0-5-0', title: 'Version 0.5.0', status: 'building', changes: { accepted: 7, total: 14 }, groups: { done: 7, owner: 3, agent: 2, define: 2 }, stages: { spec: 2, dev: 2, built: 3, done: 7, total: 14 } },
  ],
  // The board's own lines: a change once with its count of review notes (never a piece alone), and several of one hito in one line.
  waiting: [{ kind: 'accept', text: 'try and accept: Drop a step [drop-a-voided-step] (the reviews left 3 notes)', ref: 'drop-a-voided-step', since: null }],
  view: [
    { kind: 'accept', text: 'try and accept: Drop a step [drop-a-voided-step] (the reviews left 3 notes)', ref: 'drop-a-voided-step', since: null },
    {
      kind: 'accept',
      text: 'Version 0.5.0 [v0-5-0]: 2 changes wait for your acceptance (see each and answer: buddy milestone review v0-5-0)',
      ref: 'v0-5-0',
      since: null,
      count: 2,
      under: [{ kind: 'accept', text: 'try and accept: Live board [live-board] (1 departure from the prototype to decide)', ref: 'live-board', since: null }],
    },
    { kind: 'answer', text: 'answer: Which database? [q1]', ref: 'q1', since: null },
  ],
}

const ran: string[] = []
const argvs: string[][] = []
const done = (exitCode: number, stdout = '') => ({ value: { exitCode, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } })
// `language` is the person's language, as Buddy's setting of the machine holds it (find.js answers it); the board's reads are the other runs.
function engine(on: any, run: () => { value: unknown }, language = '') {
  on('command.register', () => ({ value: { command: 'buddy-panel' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('process.run', (_: unknown, e: { argv: string[] }) => {
    if (e.argv.at(-1) === 'language') return done(0, `${language}\n`)
    ran.push(e.argv.at(-1) ?? ''); argvs.push(e.argv); return run()
  })
  mock.clock(on)
  on('ui.panes', () => ({ value: [SHOWN] }))
}
const SHOWN = { id: 'buddy-panel', title: 'Buddy', isShown: true, isFocused: false, isPlaced: true }

// Opens every change of what waits that is folded (each has its own button).
const openAll = async (ui: any) => { for (const b of (await ui.findAll({ type: 'Button' })).filter((b: any) => b.key?.startsWith('open-'))) await ui.press({ key: b.key }) }
const asks = async (ui: any) => (await ui.findAll({ type: 'Button' })).filter((b: any) => b.key?.startsWith('ask-')).map((b: any) => b.key)

// What the panel says in each language: the board's English lines as they are, or in Spanish with the board page's table; the rest are the panel's own words.
const SAYS = {
  en: {
    note: /^try and accept: Drop a step \[drop-a-voided-step\] \(the reviews left 3 notes\)$/, group: /^3 changes$/, departure: /1 departure from the prototype to decide/, answer: /^answer: Which database\?/,
    piece: /^Piece 1 of 2 of the change «The board refreshes itself»$/, tasks: /1 of 4 tasks done$/, milestone: /^Milestone: Version 0.5.0$/, accepted: /^Of its 14 changes: 2 in specification · 2 in development · 3 built, not accepted · 7 in verification or done$/, heads: ['4 changes wait for you', 'Now', 'Next'], buttons: ['Refresh', 'Open the full board'],
    acts: ['Answer', 'Review the milestone', 'Try and accept', 'Try and accept'],
    ask: ['I want to answer the question [q1]', 'I want to review the changes of the milestone [v0-5-0]', 'Show me the summary to accept [live-board]', 'Show me the summary to accept [drop-a-voided-step]'],
  },
  es: {
    note: /^prueba y acepta: Drop a step \[drop-a-voided-step\] \(las revisiones dejaron 3 notas\)$/, group: /^3 cambios$/, departure: /1 desviación del prototipo por decidir/, answer: /^responde: Which database\?/,
    piece: /^Pieza 1 de 2 del cambio «The board refreshes itself»$/, tasks: /1 de 4 tareas hechas$/, milestone: /^Hito: Version 0.5.0$/, accepted: /^De sus 14 cambios: 2 en especificación · 2 en desarrollo · 3 construidos sin aceptar · 7 en verificación o hechos$/, heads: ['4 cambios esperan por ti', 'Ahora', 'Sigue'], buttons: ['Actualizar', 'Abrir el tablero completo'],
    acts: ['Responder', 'Revisar el hito', 'Probar y aceptar', 'Probar y aceptar'],
    ask: ['Quiero responder la pregunta [q1]', 'Quiero revisar los cambios del hito [v0-5-0]', 'Muéstrame el resumen para aceptar [live-board]', 'Muéstrame el resumen para aceptar [drop-a-voided-step]'],
  },
} as const

for (const language of ['en', 'es'] as const) {
  const say = SAYS[language]
  test(`the panel shows what waits, what is built, what comes next and the milestone, on every surface, in ${language === 'en' ? 'English' : 'Spanish'}`, async ($, on) => {
    let filled = ''
    engine(on, () => done(0, JSON.stringify(BOARD)), language)
    on('prompt.fill', (_: unknown, e: { text: string }) => { filled = e.text; return { isFilled: true } })
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    await $.command.run({ command: 'buddy-panel', args: '' })
    // Four changes and one question wait, so what waits folds; it is unfolded and each change opened once (it stays so across mounts) to see every line.
    const first = await $.ui.mount({ ...PANE, surface: 'terminal' })
    await first.press({ key: 'fold' })
    await openAll(first)
    await first.unmount()

    for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
      const ui = await $.ui.mount({ ...PANE, surface })
      for (const re of [say.note, say.group, say.departure, say.answer, say.piece, say.tasks, say.milestone, say.accepted, /^Tests are classified$/, /See how the work is split/]) expect((await ui.find({ type: 'Text', text: re }))?.text).toBeDefined()
      for (const h of say.heads) expect((await ui.find({ type: 'Text', text: new RegExp(`^${h}$`) }))?.text).toBeDefined()
      if (language === 'es') expect(await ui.find({ type: 'Text', text: /try and accept/ })).toBeUndefined()
      expect(await ui.find({ type: 'Text', text: /Measure the slow files/ })).toBeUndefined()
      await ui.unmount()
    }

    const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
    // R259: each button names its act, with no hint and no command of Buddy's program on the lines.
    const keys = ['ask-answer-q1', 'ask-accept-v0-5-0', 'ask-accept-live-board', 'ask-accept-drop-a-voided-step']
    for (const [i, act] of say.acts.entries()) expect((await ui.find({ type: 'Button', key: keys[i] }))?.props.label).toMatch(new RegExp(`^${act}: `))
    expect(await ui.find({ type: 'Text', text: /goes to the text box|va al cuadro de texto|buddy milestone review|Ask Buddy|Pedírselo/ })).toBeUndefined()
    for (const [i, want] of say.ask.entries()) {
      await ui.press({ key: keys[i] })
      expect(filled).toBe(want)
    }
    await ui.press({ key: 'page' })
    expect(ran).toContain('open')
    expect(argvs.at(-1)?.slice(0, 2)).toEqual(['node', '-e'])
    await ui.unmount()
  })
}

// The height of the thin line over each section, outside the terminal.
const LINE = 0.06
// The bars drawn, top to bottom: each one's width and height, and its coloured parts.
const barsOf = async (ui: any) => {
  const boxes = (await ui.findAll({ type: 'Box' }) as any[]).filter(b => b.props.backgroundColor && b.props.height !== LINE)
  const bars: { width: unknown; height: unknown; parts: [string, string][] }[] = []
  for (const { props: p } of boxes) {
    if (p.backgroundColor === 'promptBorder') bars.push({ width: p.width, height: p.height, parts: [] })
    else bars.at(-1)!.parts.push([p.backgroundColor, p.width])
  }
  return bars
}

// R285 (show-milestone-progress-in-panel, AC1, AC2): the milestone's bar is one continuous line as wide as the panel, each group in its colour and in the board page's order
// (done, your turn, in progress, to define), shared out by the board's four stages (show-three-stages-from-records); a board from an older program, with no stages nor groups, still draws its accepted ones.
test('the milestone bar is one line as wide as the panel, coloured by group in the page\'s order, with the counts under it', async ($, on) => {
  let board: object = BOARD
  engine(on, () => done(0, JSON.stringify(board)))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.command.run({ command: 'buddy-panel', args: '' })
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await barsOf(ui))[0]).toEqual({ width: '100%', height: surface === 'terminal' ? 1 : 0.4, parts: [['success', '50%'], ['warning', '22%'], ['suggestion', '14%'], ['inactive', '14%']] })
    expect(await ui.find({ type: 'Text', text: /█/ })).toBeUndefined()
    expect((await ui.find({ type: 'Text', text: /^Of its 14 changes: 2 in specification · 2 in development · 3 built, not accepted · 7 in verification or done$/ }))?.text).toBeDefined()
    await ui.unmount()
  }
  board = { ...BOARD, milestones: [{ id: 'v0-5-0', title: 'Version 0.5.0', status: 'building', changes: { accepted: 7, total: 14 } }] }
  await $.command.run({ command: 'buddy-panel', args: '' })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /^Of its 14 changes: 7 in specification · 7 in verification or done$/ }))?.text).toBeDefined()
  expect((await barsOf(ui))[0]!.parts).toEqual([['success', '50%'], ['inactive', '50%']])
  await ui.unmount()
})

// order-panel-by-what-waits, AC1, as in the drawing the owner accepted: one line over each section drawn, and none for a section that is not.
test('a thin line parts the sections, one for each that is drawn', async ($, on) => {
  let board: object = BOARD
  engine(on, () => done(0, JSON.stringify(board)))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const drawn = async (surface: 'terminal' | 'desktop') => {
    const ui = await $.ui.mount({ ...PANE, surface })
    const n = surface === 'terminal'
      ? (await ui.findAll({ type: 'Text', text: /^─+$/ })).length
      : (await ui.findAll({ type: 'Box' }) as any[]).filter(b => b.props.height === LINE && b.props.width === '100%').length
    await ui.unmount()
    return n
  }
  const all = await drawn('desktop')
  expect(await drawn('terminal')).toBe(all)
  board = { ...BOARD, milestones: [] }
  await $.command.run({ command: 'buddy-panel', args: '' })
  expect(await drawn('desktop')).toBeLessThan(all)
})

// build-and-test-the-prototype, AC3: with nothing being built, Now says which stage of discovering the product the owner is in.
for (const [language, line] of [['en', 'Discovering the product: stage 2 of 3 (flows and wireframes)'], ['es', 'Descubriendo el producto: etapa 2 de 3 (flujos y wireframes)']] as const) {
  test(`while nothing is built the panel shows the discovery's stage in ${language}`, async ($, on) => {
    engine(on, () => done(0, JSON.stringify({ ...BOARD, current: [], discovery: 2 })), language)
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    await $.command.run({ command: 'buddy-panel', args: '' })
    const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
    expect((await ui.find({ type: 'Text', text: new RegExp(`^${line.replace(/[()]/g, '\\$&')}$`) }))?.text).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /Nothing is being built|Nadie está construyendo/ })).toBeUndefined()
    await ui.unmount()
  })
}

// AC1/AC5: no language set, an unknown one or an unreadable setting all mean English.
test('with no language set, or one the panel does not know, the panel speaks English', async ($, on) => {
  engine(on, () => done(0, JSON.stringify(BOARD)), 'klingon')
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /^4 changes wait for you$/ }))?.text).toBeDefined()
  expect((await ui.find({ type: 'Button', key: 'refresh' }))).toBeDefined()
  await ui.unmount()
})

test('outside a Buddy project the panel says so instead of failing', async ($, on) => {
  engine(on, () => done(3))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.command.run({ command: 'buddy-panel', args: '' })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /no Buddy \(there is no docs\/buddy\)/ }))?.text).toBeDefined()
  await ui.unmount()
})

// The owner (2026-11-23): in a project without Buddy the panel does not open by itself and does not refresh; /buddy-panel still opens it.
test('in a project without Buddy the panel opens only when asked', async ($, on) => {
  const clock = mock.clock(on)
  let opened = 0
  let reads = 0
  on('command.register', () => ({ value: { command: 'buddy-panel' } }))
  on('ui.open', () => { opened++; return { value: { isPlaced: true } } })
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('process.run', (_: unknown, e: { argv: string[] }) => { if (e.argv.at(-1) === 'language') return done(0, ''); reads++; return done(3) })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.settle()
  expect(opened).toBe(0)
  const before = reads
  await clock.advance(60_000)
  expect(reads).toBe(before)
  await $.command.run({ command: 'buddy-panel', args: '' })
  expect(opened).toBe(1)
})

test('in a Buddy project the panel opens by itself', async ($, on) => {
  const clock = mock.clock(on)
  let opened = 0
  on('command.register', () => ({ value: { command: 'buddy-panel' } }))
  on('ui.open', () => { opened++; return { value: { isPlaced: true } } })
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('process.run', (_: unknown, e: { argv: string[] }) => (e.argv.at(-1) === 'language' ? done(0, '') : done(0, JSON.stringify(BOARD))))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.settle()
  expect(opened).toBe(1)
})

test('without the board\'s program the panel says how to get it', async ($, on) => {
  engine(on, () => done(4), 'es')
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.command.run({ command: 'buddy-panel', args: '' })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /claude plugin install buddy@buddy/ }))?.text).toBeDefined()
  await ui.unmount()
})

// AC3: the panel keeps refreshing by itself, and after the mod reloads (register and session.start run again in a fresh copy) there is
// still exactly one timer: the one reload started, not two and not none.
test('the panel refreshes every minute, once, and keeps doing so after a reload', async ($, on) => {
  const clock = mock.clock(on)
  let reads = 0
  on('command.register', () => ({ value: { command: 'buddy-panel' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.panes', () => ({ value: [SHOWN] }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('process.run', (_: unknown, e: { argv: string[] }) => { if (e.argv.at(-1) === 'language') return done(0, 'es'); reads++; return { value: { exitCode: 0, stdout: JSON.stringify(BOARD), stderr: '', isStdoutTruncated: false, isStderrTruncated: false } } })

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.settle()
  const first = reads
  await clock.advance(59_000)
  expect(reads).toBe(first)
  await clock.advance(1_000)
  expect(reads).toBe(first + 1)
  await clock.advance(60_000)
  expect(reads).toBe(first + 2)

  // The reload: the module starts again and session.start runs again; a second timer would read twice in a period.
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.settle()
  const second = reads
  await clock.advance(60_000)
  expect(reads).toBe(second + 1)
  await clock.advance(60_000)
  expect(reads).toBe(second + 2)
})

// Audit findings (docs/research/2026-11-23-buddy-mod-ux-audit.md): a button is addressed by its change, so a line that arrives above it does not move the focus ring to another
// change; and the time of the last answer says what it is.
test('each Ask button is keyed by its change, not its place, and the time says "Updated"', async ($, on) => {
  const lines = [{ kind: 'answer', text: 'answer: Another? [q9]', ref: 'q9', since: null }, ...BOARD.view]
  engine(on, () => done(0, JSON.stringify({ ...BOARD, view: lines })), 'es')
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'fold' })   // what waits is folded until it is opened
  await openAll(ui)
  for (const key of ['ask-answer-q9', 'ask-accept-drop-a-voided-step', 'ask-accept-live-board', 'ask-answer-q1']) expect(await ui.find({ type: 'Button', key })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'ask-0' })).toBeUndefined()
  expect((await ui.find({ type: 'Text', text: /^Actualizado \d/ }))?.text).toBeDefined()
  await ui.unmount()
})

// The desktop app and VS Code draw a Button's label, and VS Code does not cut it at the pane's edge (seen on Windows, 2026-11-23): each Ask
// button's label stays short and still names its change.
test('each Ask button has a short label that names its change', async ($, on) => {
  engine(on, () => done(0, JSON.stringify(BOARD)))
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'vscode' })
  await ui.press({ key: 'fold' })
  await openAll(ui)
  const asked = (await ui.findAll({ type: 'Button' })).filter(b => b.key?.startsWith('ask-'))
  expect(asked.length).toBeGreaterThan(0)
  for (const b of asked) expect(String(b.props.label).length).toBeLessThanOrEqual(30)
  expect(asked.find(b => b.key === 'ask-accept-live-board')?.props.label).toBe('Try and accept: live-board')
  await ui.unmount()
})

// R259 AC1/AC2: every kind of line gets its own act, in both languages, and no line shows a command of Buddy's program.
const KINDS = [
  { kind: 'accept', text: 'accept the milestone: Version 2 [v2]', ref: 'v2', since: null },
  { kind: 'accept', text: 'decide: Save books [save-books]: the work stopped after several reviews and needs your decision', ref: 'save-books', since: null },
  { kind: 'merge', text: 'merge branch feature/x into main: 3 slices accepted', ref: 'feature/x', since: null },
  { kind: 'answer', text: 'answer: Which database? [q1]', ref: 'q1', since: null },
  { kind: 'accept', text: '2 priorities proposed by Buddy wait for your confirmation (buddy requests confirm --priorities, or change the ones you disagree with)', ref: null, since: null },
  { kind: 'accept', text: 'Version 0.5.0 [v0-5-0]: 4 changes wait for your acceptance (see each and answer: buddy milestone review v0-5-0)', ref: 'v0-5-0', since: null, count: 4 },
  { kind: 'accept', text: 'Outside any milestone: 2 changes wait for your acceptance (see them: buddy slice list, then buddy slice accept-card <change>)', ref: null, since: null, count: 2 },
]
const ACTS = { en: ['Accept the milestone', 'Decide', 'Merge', 'Answer', 'Review the changes', 'Review the milestone'], es: ['Aceptar el hito', 'Decidir', 'Integrar', 'Responder', 'Revisar los cambios', 'Revisar el hito'] }
for (const language of ['en', 'es'] as const) {
  test(`each kind of line names its act and shows no command, in ${language}`, async ($, on) => {
    engine(on, () => done(0, JSON.stringify({ ...BOARD, view: KINDS, waiting: KINDS.filter((w: any) => !w.count) })), language)
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
    await ui.press({ key: 'fold' })
    await openAll(ui)
    const labels = (await ui.findAll({ type: 'Button' })).filter(b => b.key?.startsWith('ask-')).map(b => String(b.props.label))
    expect(labels.length).toBe(KINDS.length + 1)   // the change stopped by its reviews shows first and again inside its change
    for (const act of ACTS[language]) expect(labels.some(x => x.startsWith(`${act}`))).toBe(true)
    expect(await ui.find({ type: 'Text', text: /buddy |--priorities|\[v0-5-0\]/ })).toBeUndefined()
    for (const re of [/^Version 0\.5\.0$/, language === 'en' ? /^4 changes$/ : /^4 cambios$/]) expect((await ui.find({ type: 'Text', text: re }))?.text).toBeDefined()
    await ui.unmount()
  })
}

test('the panel shows the project name at the top when the board provides it', async ($, on) => {
  engine(on, () => done(0, JSON.stringify({ ...BOARD, project: 'my-project' })))
  await $.session.start({ cwd: '/tmp/my-project', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /^my-project$/ }))?.text).toBe('my-project')
  await ui.unmount()
})

test('the step bar is drawn as the milestone\'s and sections render as Project -> Waiting for you -> Milestone -> Now -> Next', async ($, on) => {
  engine(on, () => done(0, JSON.stringify({ ...BOARD, project: 'my-project' })))
  await $.session.start({ cwd: '/tmp/my-project', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await barsOf(ui))[1]).toEqual({ width: '100%', height: 1, parts: [['success', '25%']] })
  expect((await ui.find({ type: 'Text', text: /^1 of 4 tasks done$/ }))?.text).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /[●○█]/ })).toBeUndefined()
  const texts = (await ui.findAll({ type: 'Text' })).map(t => t.text)
  const idx = (re: RegExp) => texts.findIndex(t => re.test(t))
  expect(idx(/^my-project$/)).toBeGreaterThanOrEqual(0)
  expect(idx(/^my-project$/)).toBeLessThan(idx(/^4 changes wait for you$/))
  expect(idx(/^4 changes wait for you$/)).toBeLessThan(idx(/^Milestone: Version 0\.5\.0$/))
  expect(idx(/^Milestone: Version 0\.5\.0$/)).toBeLessThan(idx(/^Now$/))
  expect(idx(/^Now$/)).toBeLessThan(idx(/^Next$/))
  await ui.unmount()
})

// order-panel-by-what-waits: with more than three things (changes, and lines of no change) the changes fold behind one button, what stops the work and the
// questions stay in view with their buttons, and the rest is said by name and number; three or fewer show whole.
const LONG = [
  { kind: 'accept', text: 'try and accept: Save books [save-books]', ref: 'save-books', since: null },
  { kind: 'answer', text: 'answer: Which database? [q1]', ref: 'q1', since: null },
  { kind: 'accept', text: 'try and accept: Export CSV [export-csv]', ref: 'export-csv', since: null },
  { kind: 'step', stops: true, text: 's1.md, the record of the step s1, waits for your approval: read it whole and approve it with buddy context approve s1.md --by owner', ref: 's1.md', since: null },
  { kind: 'accept', text: 'accept the milestone: Version 2 [v2]', ref: 'v2', since: null },
]
const board = (view: object[]) => JSON.stringify({ ...BOARD, view, waiting: view.filter((w: any) => w.count == null) })
const FOLDED = {
  en: { head: '2 changes wait for you', also: 'Also: 1 milestone to accept', open: 'See change by change', close: 'Hide' },
  es: { head: '2 cambios esperan por ti', also: 'Además: 1 hito por aceptar', open: 'Ver cambio por cambio', close: 'Ocultar' },
} as const
for (const language of ['en', 'es'] as const) {
  const f = FOLDED[language]
  test(`more than three things waiting fold behind one button, with what stops the work and the questions in view, in ${language}`, async ($, on) => {
    engine(on, () => done(0, board(LONG)), language)
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    for (const surface of ['terminal', 'desktop'] as const) {
      const ui = await $.ui.mount({ ...PANE, surface })
      for (const t of [f.head, f.also]) expect((await ui.find({ type: 'Text', text: new RegExp(`^${t}$`) }))?.text).toBeDefined()
      expect(await asks(ui)).toEqual(['ask-step-s1.md', 'ask-answer-q1'])
      expect(await ui.find({ type: 'Text', text: /Save books/ })).toBeUndefined()
      expect((await ui.find({ type: 'Button', key: 'fold' }))?.text).toBe(f.open)
      await ui.press({ key: 'fold' })
      expect(await asks(ui)).toEqual(['ask-step-s1.md', 'ask-answer-q1', 'ask-accept-v2'])
      expect((await ui.find({ type: 'Text', text: /^Save books$/ }))?.text).toBeDefined()
      await openAll(ui)
      expect(await asks(ui)).toEqual(['ask-step-s1.md', 'ask-answer-q1', 'ask-accept-save-books', 'ask-accept-export-csv', 'ask-accept-v2'])
      expect((await ui.find({ type: 'Button', key: 'fold' }))?.text).toBe(f.close)
      await openAll(ui)   // closes them again, for the next surface
      await ui.press({ key: 'fold' })
      await ui.unmount()
    }
  })
}

test('three things or fewer show whole: no button to fold or open, every button in view', async ($, on) => {
  engine(on, () => done(0, board(LONG.slice(0, 3))))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Button', key: 'fold' })).toBeUndefined()
  expect(await ui.find({ type: 'Button', key: 'open-save-books' })).toBeUndefined()
  expect(await asks(ui)).toEqual(['ask-answer-q1', 'ask-accept-save-books', 'ask-accept-export-csv'])
  await ui.unmount()
})

test('what waits stays unfolded across refreshes until something new waits, which folds it again', async ($, on) => {
  const clock = mock.clock(on)
  let view = LONG
  on('command.register', () => ({ value: { command: 'buddy-panel' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.panes', () => ({ value: [SHOWN] }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('process.run', (_: unknown, e: { argv: string[] }) => (e.argv.at(-1) === 'language' ? done(0, '') : done(0, board(view))))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.settle()
  let ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'fold' })
  await ui.press({ key: 'open-export-csv' })
  expect((await asks(ui)).length).toBe(4)
  await ui.unmount()
  view = LONG.slice(1)   // one leaves: nothing new
  await clock.advance(60_000)
  ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await asks(ui)).toEqual(['ask-step-s1.md', 'ask-answer-q1', 'ask-accept-export-csv', 'ask-accept-v2'])
  await ui.unmount()
  view = [...LONG.slice(1), { kind: 'answer', text: 'answer: Which host? [q2]', ref: 'q2', since: null }]   // something new waits
  await clock.advance(60_000)
  ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await asks(ui)).toEqual(['ask-step-s1.md', 'ask-answer-q1', 'ask-answer-q2'])
  await ui.unmount()
})

// count-milestone-changes-in-panel-fold: each change of a milestone's group counts as one change, the group's number and each line under it.
const group = (n: number, under: string[] = []) => ({
  kind: 'accept', ref: 'primera-entrega', since: null, count: n,
  text: `Primera entrega [primera-entrega]: ${n} changes wait for your acceptance (see each and answer: buddy milestone review primera-entrega)`,
  under: under.map(r => ({ kind: 'accept', text: `try and accept: ${r} [${r}] (1 departure from the prototype to decide)`, ref: r, since: null })),
})
for (const language of ['en', 'es'] as const) {
  test(`one milestone group of 19 changes folds, with only its Review the milestone button, in ${language}`, async ($, on) => {
    engine(on, () => done(0, board([group(19)])), language)
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    for (const surface of ['terminal', 'desktop'] as const) {
      const ui = await $.ui.mount({ ...PANE, surface })
      expect((await ui.find({ type: 'Text', text: language === 'en' ? /^19 changes wait for you$/ : /^19 cambios esperan por ti$/ }))?.text).toBeDefined()
      expect((await ui.find({ type: 'Text', text: /^Primera entrega$/ }))?.text).toBeDefined()
      expect(await asks(ui)).toEqual(['ask-accept-primera-entrega'])
      expect((await ui.find({ type: 'Button', key: 'ask-accept-primera-entrega' }))?.text).toBe(language === 'en' ? 'Review the milestone' : 'Revisar el hito')
      await ui.unmount()
    }
  })
}

test('a group\'s lines under it count one each; unfolded and opened, every listed change has its button', async ($, on) => {
  let filled = ''
  engine(on, () => done(0, board([group(19, ['a1', 'a2']), LONG[1]!])))
  on('prompt.fill', (_: unknown, e: { text: string }) => { filled = e.text; return { isFilled: true } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /^21 changes wait for you$/ }))?.text).toBeDefined()
  expect(await asks(ui)).toEqual(['ask-answer-q1', 'ask-accept-primera-entrega'])
  await ui.press({ key: 'ask-accept-primera-entrega' })
  expect(filled).toBe('I want to review the changes of the milestone [primera-entrega]')
  await ui.press({ key: 'fold' })
  await openAll(ui)
  expect(await asks(ui)).toEqual(['ask-answer-q1', 'ask-accept-primera-entrega', 'ask-accept-a1', 'ask-accept-a2'])
  await ui.unmount()
})

test('a group of two changes and one more thing is three: the panel shows them whole', async ($, on) => {
  engine(on, () => done(0, board([group(2), LONG[1]!])))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Button', key: 'fold' })).toBeUndefined()
  expect(await asks(ui)).toEqual(['ask-answer-q1', 'ask-accept-primera-entrega'])
  await ui.unmount()
})

test('the version of Buddy shows under the buttons and its button asks now for a newer one', async ($, on) => {
  const version = { running: '0.9.3', latest: '0.9.3', newer: false, checked: '2026-12-28T02:42:18Z', failed: false }
  engine(on, () => done(0, JSON.stringify({ ...BOARD, follows: { name: 'our-library', version: 'v1.0.0', newer: 'v1.1.0' }, version: ran.includes('check') ? { ...version, latest: '0.9.4', newer: true } : version })))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /^Buddy 0\.9\.3 · up to date/ }))?.text).toBeDefined()
  expect((await ui.find({ type: 'Text', text: /^This project follows the library our-library v1\.0\.0 · v1\.1\.0 exists$/ }))?.text).toBeDefined()
  await ui.press({ key: 'check' })
  expect(ran).toContain('check')
  expect((await ui.find({ type: 'Text', text: /^Buddy 0\.9\.3 · new version 0\.9\.4$/ }))?.text).toBeDefined()
  await ui.unmount()
})

test('the check button says at once that Buddy is looking, the panel stays usable, and a later reading shows what was found (keep-board-from-waiting)', async ($, on) => {
  const version = { running: '0.9.3', latest: '0.9.3', newer: false, checked: '2026-12-28T02:42:18Z', failed: false }
  const follows = { name: 'our-library', version: 'v1.0.0', newer: null, checked: '2026-12-28T02:42:18Z', failed: false }
  // what Buddy's board says: before the button, while the check is under way, and once it ended
  let at: 'before' | 'looking' | 'done' = 'before'
  engine(on, () => { if (ran.at(-1) === 'check') at = 'looking'; return done(0, JSON.stringify(at === 'looking' ? { ...BOARD, version: { ...version, checking: true }, follows: { ...follows, checking: true } } : { ...BOARD, version, follows: at === 'done' ? { ...follows, newer: 'v1.1.0' } : follows })) })
  ran.length = 0
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'check' })
  expect((await ui.find({ type: 'Text', text: /^Buddy 0\.9\.3 · looking for new versions$/ }))?.text).toBeDefined()
  expect((await ui.find({ type: 'Text', text: /^This project follows the library our-library v1\.0\.0 · looking for new versions$/ }))?.text).toBeDefined()
  expect((await ui.find({ type: 'Button', key: 'refresh' }))).toBeDefined()
  at = 'done'
  await ui.press({ key: 'refresh' })
  expect((await ui.find({ type: 'Text', text: /^This project follows the library our-library v1\.0\.0 · v1\.1\.0 exists · versions checked .+$/ }))?.text).toBeDefined()
  await ui.unmount()
})

// show-and-check-panel-version: both lines in the footer (Buddy and Panel), checking, newer, failed without raw errors, and older Buddy without panel_latest.
test('the footer shows the panel version alongside Buddy, checks for newer panel versions, reports failure plainly, and tolerates an older Buddy', async ($, on) => {
  const base = { running: '0.9.6', latest: '0.9.6', newer: false, panel_latest: '0.5.3', checked: '2026-12-28T02:42:18Z', failed: false }
  let version: object = base
  engine(on, () => done(0, JSON.stringify({ ...BOARD, version })))
  on('fs.read', (_: unknown, e: { path: string }) => e.path.endsWith('plugin.json') ? { value: JSON.stringify({ version: '0.5.3' }) } : { deny: 'missing' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /^Buddy 0\.9\.6 · up to date/ }))?.text).toBeDefined()
  expect((await ui.find({ type: 'Text', text: /^Panel 0\.5\.3 · up to date/ }))?.text).toBeDefined()
  version = { ...base, checking: true }
  await ui.press({ key: 'check' })
  expect((await ui.find({ type: 'Text', text: /^Buddy 0\.9\.6 · looking for new versions$/ }))?.text).toBeDefined()
  expect((await ui.find({ type: 'Text', text: /^Panel 0\.5\.3 · looking for new versions$/ }))?.text).toBeDefined()
  version = { ...base, panel_latest: '0.5.4' }
  await ui.press({ key: 'refresh' })
  expect((await ui.find({ type: 'Text', text: /^Panel 0\.5\.3 · new version 0\.5\.4$/ }))?.text).toBeDefined()
  version = { ...base, panel_latest: null, failed: true }
  await ui.press({ key: 'refresh' })
  expect((await ui.find({ type: 'Text', text: /^Panel 0\.5\.3 · could not check for new versions$/ }))?.text).toBeDefined()
  version = { running: '0.9.6', latest: '0.9.6', newer: false, checked: '2026-12-28T02:42:18Z', failed: true }
  await ui.press({ key: 'refresh' })
  expect((await ui.find({ type: 'Text', text: /^Panel 0\.5\.3$/ }))?.text).toBeDefined()
  await ui.unmount()
})

// ask-board-only-while-shown: the board is asked for only while the panel is shown, and by one query at a time. `ran` of this session is in `seen`
// (the board's reads by their find.js word); `panes` is what Claude Code says of the panel, and `slow` makes the next read take that long.
function watched(on: any) {
  const state = { clock: mock.clock(on), seen: [] as string[], panes: [SHOWN] as object[], slow: 0, fail: false }
  on('command.register', () => ({ value: { command: 'buddy-panel' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.panes', () => ({ value: state.panes }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('process.run', async (_: unknown, e: { argv: string[] }) => {
    if (e.argv.at(-1) === 'language') return done(0, '')
    state.seen.push(e.argv.at(-1) ?? '')
    const wait = state.slow
    state.slow = 0
    if (wait) await state.clock.sleep(wait)
    return state.fail ? done(1) : done(0, JSON.stringify({ ...BOARD, version: { running: '0.9.6' } }))
  })
  return state
}
const start = async ($: any, state: ReturnType<typeof watched>) => {
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await state.clock.settle()
}

test('with the panel closed the board is not asked for until it is opened again (AC1)', async ($, on) => {
  const state = watched(on)
  await start($, state)
  state.panes = []
  const before = state.seen.length
  await state.clock.advance(180_000)
  expect(state.seen.length).toBe(before)
  state.panes = [SHOWN]
  await $.command.run({ command: 'buddy-panel', args: '' })
  expect(state.seen.length).toBe(before + 1)
  await state.clock.advance(60_000)
  expect(state.seen.length).toBe(before + 2)
})

test('behind another tab the board is not asked for; shown again, at once and then every minute (AC2)', async ($, on) => {
  const state = watched(on)
  await start($, state)
  state.panes = [{ ...SHOWN, isShown: false }]
  const before = state.seen.length
  await state.clock.advance(150_000)
  expect(state.seen.length).toBe(before)
  state.panes = [SHOWN]
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await state.clock.settle()
  expect(state.seen.length).toBe(before + 1)
  await state.clock.advance(59_000)
  expect(state.seen.length).toBe(before + 1)
  await state.clock.advance(1_000)
  expect(state.seen.length).toBe(before + 2)
  await ui.unmount()
})

test('a query never starts while the one before runs, and a press of the check button is kept for when it ends (AC3)', async ($, on) => {
  const state = watched(on)
  await start($, state)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const before = state.seen.length
  state.slow = 5_000
  await state.clock.advance(60_000)
  expect(state.seen.slice(before)).toEqual(['json'])
  const pressed = [ui.press({ key: 'check' }), ui.press({ key: 'refresh' })]
  await state.clock.advance(4_000)
  expect(state.seen.slice(before)).toEqual(['json'])
  await state.clock.advance(1_000)
  await Promise.all(pressed)
  expect(state.seen.slice(before)).toEqual(['json', 'check'])
  await state.clock.advance(60_000)
  expect(state.seen.slice(before)).toEqual(['json', 'check', 'json'])
  await ui.unmount()
})

test('a query that fails leaves the way free for the next one (AC3)', async ($, on) => {
  const state = watched(on)
  await start($, state)
  state.fail = true
  const before = state.seen.length
  await state.clock.advance(60_000)
  await state.clock.advance(60_000)
  expect(state.seen.length).toBe(before + 2)
})

test('a Claude Code that cannot say which panel is shown goes on refreshing as before (AC4)', async ($, on) => {
  const clock = mock.clock(on)
  let reads = 0
  on('command.register', () => ({ value: { command: 'buddy-panel' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.panes', () => ({ deny: 'no such call' }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('process.run', (_: unknown, e: { argv: string[] }) => { if (e.argv.at(-1) === 'language') return done(0, ''); reads++; return done(0, JSON.stringify(BOARD)) })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.settle()
  const before = reads
  await clock.advance(60_000)
  expect(reads).toBe(before + 1)
})

// order-panel-by-what-waits, AC9 and AC10. `answers` is what the board does the next time it is asked: its JSON, or a failure of the program that runs it.
function answering(on: any, language = '') {
  const state = { clock: mock.clock(on), reads: 0, fail: false, slow: 0, board: BOARD as object }
  on('command.register', () => ({ value: { command: 'buddy-panel' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.panes', () => ({ value: [SHOWN] }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('process.run', async (_: unknown, e: { argv: string[] }) => {
    if (e.argv.at(-1) === 'language') return done(0, language)
    state.reads++
    const wait = state.slow
    state.slow = 0
    if (wait) await state.clock.sleep(wait)
    return state.fail ? { deny: 'HooksError: $.process.run(node) aborted' } : done(0, JSON.stringify(state.board))
  })
  return state
}
const texts = async (ui: any) => (await ui.findAll({ type: 'Text' })).map((t: any) => t.text as string)
for (const [language, updated, line, never] of [['en', /^Updated \d/, 'I could not update it now, I will try again', 'The board did not answer; I will try again.'], ['es', /^Actualizado \d/, 'No pude actualizar ahora; lo intentaré de nuevo', 'El tablero no respondió; lo intentaré de nuevo.']] as const) {
  test(`with no answer the panel keeps what it showed, with its time and one line, and no error text of a program, in ${language}`, async ($, on) => {
    const state = answering(on, language)
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    await state.clock.settle()
    const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
    const before = (await texts(ui)).filter(t => !updated.test(t))
    state.fail = true
    await ui.press({ key: 'refresh' })
    const after = await texts(ui)
    expect(after.filter(t => !updated.test(t))).toEqual(before)
    expect(after.some(t => updated.test(t) && t.endsWith(`· ${line}`))).toBe(true)
    expect(after.some(t => /HooksError|aborted/.test(t))).toBe(false)
    state.fail = false
    await ui.press({ key: 'refresh' })
    expect((await texts(ui)).some(t => t.includes(line))).toBe(false)
    await ui.unmount()
  })
  test(`a panel that never had an answer shows the failure alone, in ${language}`, async ($, on) => {
    const state = answering(on, language)
    state.fail = true
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    await state.clock.settle()
    const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
    expect(await texts(ui)).toEqual([never])
    await ui.unmount()
  })
}

test('after a slow answer the panel waits ten times what it took, at most ten minutes, and the button asks at once', async ($, on) => {
  const state = answering(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await state.clock.settle()
  state.slow = 20_000
  await state.clock.advance(60_000)
  await state.clock.advance(20_000)
  const a = state.reads
  await state.clock.advance(199_000)
  expect(state.reads).toBe(a)
  await state.clock.advance(1_000)
  expect(state.reads).toBe(a + 1)
  state.slow = 90_000
  await state.clock.advance(60_000)
  await state.clock.advance(90_000)
  const b = state.reads
  await state.clock.advance(599_000)
  expect(state.reads).toBe(b)
  await state.clock.advance(1_000)
  expect(state.reads).toBe(b + 1)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'refresh' })
  expect(state.reads).toBe(b + 2)
  await ui.unmount()
})

test('the rework and the check times are folded behind one button, last, as rows of one name and one figure, and folded again when the panel opens', async ($, on) => {
  const state = answering(on)
  const check = (minutes: number) => ({ measured: 1, not_measured: 0, machines: [{ machine: 'Windows', checks: 1, minutes, parts: [{ part: 'reviewer', minutes }] }] })
  state.board = { ...BOARD, slices: [...BOARD.slices, { id: 'quick', title: 'A quick one', change: null, milestone: 'v0-5-0', status: 'delivered', check_times: check(4) }, { id: 'slow', title: 'A slow one', change: null, milestone: 'v0-5-0', status: 'delivered', check_times: check(30) }],
    milestones: [{ ...BOARD.milestones[1], rework: { built: 8, after_delivery: 5, to_definition: 0, rounds: 31, fixes: 0, partial: 0 }, check_times: check(34) }] }
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await state.clock.settle()
  let ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await texts(ui)).includes('A slow one') && (await texts(ui)).includes('30 min')).toBe(false)
  await ui.press({ key: 'numbers' })
  const t = await texts(ui)
  expect(t.indexOf('Sent back after delivery')).toBeGreaterThan(t.indexOf('Next'))
  expect(t.indexOf('A slow one')).toBeLessThan(t.lastIndexOf('A quick one'))
  expect(t.includes('30 min') && t.includes('The whole milestone')).toBe(true)
  expect(t.some(x => /reviewer|Windows/.test(x))).toBe(false)
  await ui.unmount()
  await $.command.run({ command: 'buddy-panel', args: '' })
  ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await texts(ui)).includes('The whole milestone')).toBe(false)
  await ui.unmount()
})

test('with nothing built and nothing queued one line says so, and why when the limit is reached', async ($, on) => {
  engine(on, () => done(0, JSON.stringify({ ...BOARD, current: [], next: null, untried: { count: 12, limit: 5 } })))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  const t = await texts(ui)
  expect(t.includes('Nothing is being built: 12 changes wait to be tried and the limit is 5')).toBe(true)
  expect(t.some(x => x === 'Now' || x === 'Next' || /12 of 5/.test(x))).toBe(false)
  await ui.unmount()
})
