import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Change, Item, Snapshot, Waiting } from '../types'
import { SCRIPT } from './find.js'
import { TEXT, GROUPS, groupsOf, stagesOf, milestoneText, es, lang, shown, actOf, waitsOf, isLong, foldOf, alsoText, numbersOf, untriedOf, untriedText, idleText, versionLine, panelVersionLine, libraryLine } from './words.js'
import type { Fold, Groups, Lang, Stages } from './words.js'

// Claude Code's panel of the change `buddy-mod`: it reads Buddy's board (`buddy board --json`) and holds no logic of its own. Its buttons
// never act: they put a request in the text box and the owner sends it, so an acceptance is still said in the conversation (R217, R244).
// Its words are English unless the person set another language on their machine (`buddy tools language es`, read by find.js): this Claude Code's
// mod API gives a mod no language of the viewer to follow.
const PANE = 'buddy-panel'
const TITLE = 'Buddy'
// While shown it asks again every minute, and waits at least ten times what the last answer took, at most ten minutes.
const EVERY_MS = 60_000
const AT_MOST_MS = 600_000
const snapshot = atom({ plugin: 'buddy-panel', key: 'snapshot' } as const, null, { shape: 'snapshot-14' })
// Whether what waits is unfolded change by change, which changes are open and the lines the last reading had: it stays as the owner left it until a new line arrives (words.js foldOf).
const fold = atom({ plugin: 'buddy-panel', key: 'fold' } as const, null, { shape: 'fold-2' })
// Whether the rework and the check times are unfolded: they start folded each time the panel opens.
const numbers = atom({ plugin: 'buddy-panel', key: 'numbers' } as const, false, { shape: 'numbers-1' })

// Buddy's program is found by hooks/find.js (a small Node program: see there). `json` reads the board; `open` writes its full page and opens it.
const FIND = ['node', '-e', SCRIPT, 'json']
// `check` also has Buddy's repository and the project's library asked now: Buddy answers at once that he is looking, and a later refresh shows what
// he found. Its longer limit is for an older Buddy, which waits for the library.
const CHECK = ['node', '-e', SCRIPT, 'check']
const OPEN = ['node', '-e', SCRIPT, 'open']
const LANGUAGE = ['node', '-e', SCRIPT, 'language']

type Board = {
  now: string
  project?: string
  discovery?: 1 | 2 | 3 | null
  current?: { id: string; title: string; change?: string | null; step?: { n: number; total: number; text: string } | null }[]
  next?: { id: string; title: string; kind?: string; status: string; change?: { id: string; title: string } | null } | null
  milestones?: { id: string; title: string; status: string; changes: { accepted: number; total: number }; groups?: Groups; stages?: Stages; rework?: unknown; check_times?: unknown }[]
  waiting?: Waiting[]
  untried?: { count: number; limit: number }
  version?: unknown
  follows?: unknown
  view?: Waiting[]
  slices?: { id: string; title: string; change?: string | null; rank?: number; steps?: { done: number; total: number }; milestone?: string | null; status?: string; check_times?: unknown }[]
}

const empty = (error: Snapshot['error'], l: Lang): Snapshot => ({ at: '', lang: l, projectName: '', current: [], next: null, milestone: null, waits: waitsOf({}), error })

// What a piece belongs to: its change's title and its place among the change's pieces, in the board's order.
function pieceOf(b: Board, id: string, change: string | null | undefined): Item['of'] {
  if (!change) return null
  const rows = b.slices ?? []
  const pieces = rows.filter(r => r.change === change).sort((x, y) => (x.rank ?? 0) - (y.rank ?? 0))
  return { title: rows.find(r => r.id === change)?.title ?? change, n: pieces.findIndex(r => r.id === id) + 1, total: pieces.length }
}

function item(b: Board, id: string, title: string, change: string | null | undefined, status = ''): Item {
  // The board names a step only while one is open; the piece's own count says how many are done.
  const steps = (b.slices ?? []).find(r => r.id === id)?.steps
  return { id, title, of: pieceOf(b, id, change), done: steps?.done ?? 0, total: steps?.total ?? 0, status }
}

function fromBoard(b: Board, l: Lang, fallback = '', panelVersion = ''): Snapshot {
  const ms = b.milestones ?? []
  const open = ms.find(m => m.status === 'building') ?? ms.find(m => m.status !== 'accepted') ?? null
  const n = b.next
  return {
    at: b.now,
    lang: l,
    projectName: b.project || fallback,
    current: (b.current ?? []).map(c => item(b, c.id, c.title, c.change)),
    discovery: b.discovery ?? null,
    next: !n ? null : n.kind === 'milestone' ? { ...item(b, n.id, n.title, null, 'waits'), label: 'milestone' } : item(b, n.id, n.title, n.change?.id, n.status),
    milestone: open ? { id: open.id, title: open.title, stages: stagesOf(open), groups: groupsOf(open) } : null,
    // What waits, read from the board's own lines: the panel adds nothing and drops nothing.
    waits: waitsOf(b),
    untried: untriedOf(b),
    numbers: numbersOf(b, open, l),
    version: versionLine(b, l),
    panel: panelVersionLine(b, panelVersion, l),
    library: libraryLine(b, l),
    error: null,
  }
}

// What a button puts in the text box, in the owner's words, for Buddy to answer in the conversation. A line for several changes of a hito
// (the board's group line) asks for the review of that hito, where each one is seen and answered.
function ask(w: Waiting, l: Lang): string {
  const q = TEXT[l].request
  const what = w.ref ? `[${w.ref}]` : `«${l === 'es' ? es(w.text) : w.text}»`
  const v = q[actOf(w)]
  return typeof v === 'function' ? v(what) : v
}
// How much of a change's tasks is done, in whole percent.
const stepFull = (done: number, total: number, n = 100) => (total > 0 ? Math.min(n, Math.max(0, Math.round((n * done) / total))) : 0)
// The open milestone's bar (R285): one line as wide as the panel, each group in the colour of its group on the board page (the theme's own green, orange,
// blue and grey, so it follows a light or dark terminal), shared out by the counts in whole percent with every group that has one keeping some. Drawn with
// coloured boxes, never with letters: outside the terminal a run of block letters is short and shows a seam between every two (the owner, 2027-01-01).
// The line written under it carries the groups without colour (DSN-9).
const COLOR: Record<keyof Groups, string> = { done: 'success', owner: 'warning', agent: 'suggestion', define: 'inactive' }
const shares = (g: Groups, n = 100): Groups => {
  const t = GROUPS.reduce((s, k) => s + g[k], 0)
  if (!t) return { done: 0, owner: 0, agent: 0, define: n }
  const c = { ...g }
  for (const k of GROUPS) c[k] = g[k] ? Math.max(1, Math.floor((n * g[k]) / t)) : 0
  const has = GROUPS.filter(k => g[k])
  for (let left = n - has.reduce((s, k) => s + c[k], 0); left !== 0; left += left > 0 ? -1 : 1) {
    const k = left > 0 ? [...has].sort((a, b) => (n * g[b]) / t - c[b] - ((n * g[a]) / t - c[a]))[0] : [...has].sort((a, b) => c[b] - c[a])[0]
    c[k] += left > 0 ? 1 : -1
  }
  return c
}
type Part = { key: string; color: string; width: number }
const barRows = (surface: string) => (surface === 'terminal' ? 1 : 0.4)   // the terminal draws whole rows only
const bar = (Box: any, rows: number, parts: Part[]) => (
  <Box key="bar" marginY="xs" width="100%" height={rows} flexDirection="row" backgroundColor="promptBorder">
    {parts.filter(p => p.width > 0).map(p => <Box key={p.key} width={`${p.width}%`} height={rows} backgroundColor={p.color} />)}
  </Box>
)
// The thin line over each section, as in the drawing the owner accepted. The terminal has no row thinner than a letter: there it is a short dim rule.
const rule = (Box: any, Text: any, surface: string, key: string) =>
  surface === 'terminal' ? <Text key={key} dimColor>{'─'.repeat(24)}</Text> : <Box key={key} width="100%" height={0.06} backgroundColor="promptBorder" />
// Long texts are cut by hand: this Claude Code takes no maxLines on a Text.
const cut = (text: string, room = 200) => (text.length > room ? `${text.slice(0, room - 1)}…` : text)
// The words the panel names things with (R241): a hito holds changes, a change may be cut into pieces, and a piece or a change is built
// task by task (Buddy's steps).
function What({ it, $e, l }: { it: Item; $e: any; l: Lang }) {
  const { Box, Text, rows } = $e
  const w = TEXT[l]
  const tasks = it.total > 0 ? w.tasks(it.done, it.total) : ''
  return (
    <Box flexDirection="column">
      {it.of ? (
        <Text>
          <Text dimColor>{w.piece(it.of.n, it.of.total)}</Text>«{it.of.title}»
        </Text>
      ) : (
        <Text dimColor>{it.label ? w.milestone : w.change}</Text>
      )}
      <Text>
        {it.title}
        {it.status !== '' && <Text dimColor> ({w.status[it.status] ?? it.status})</Text>}
      </Text>
      {tasks !== '' && bar(Box, rows, [{ key: 's-done', color: 'success', width: stepFull(it.done, it.total) }])}
      {tasks !== '' && <Text>{tasks}</Text>}
    </Box>
  )
}
// The time of the board's last answer, said for what it is ("Updated 10:42"), and the name of each Ask button. The desktop app and VS Code
// draw a Button's label, not its children, and VS Code does not cut a long one at the pane's edge: the label stays short (the change's ref,
// already shown on the line above, else the line cut) and still says which change it asks about.
const UPDATED: Record<Lang, string> = { en: 'Updated', es: 'Actualizado' }
const askLabel = (it: Waiting, l: Lang) => cut(`${TEXT[l].act[actOf(it)]}: ${it.ref ?? shown(it.text, l)}`, 30)
const clock = (iso: string, l: Lang) => (iso ? `${UPDATED[l]} ${new Date(iso).toLocaleTimeString(TEXT[l].time, { hour: '2-digit', minute: '2-digit' })}` : '')

let fallbackProject = ''
// What the last answer took sets how long the next one waits.
let wait = EVERY_MS
async function ownVersion($: EngineInterface): Promise<string> {
  try { return String(JSON.parse(await $.fs.read(`${$.plugin.root}/.claude-plugin/plugin.json`)).version ?? '') } catch { return '' }
}
async function query($: EngineInterface, find: string[]): Promise<void> {
  const began = await $.clock.now()
  let snap: Snapshot | null = null   // null: the board did not answer
  let l: Lang = 'en'
  try {
    const [r, g, pv] = await Promise.all([
      $.process.run(find, { timeoutMs: find === CHECK ? 180_000 : 60_000 }).catch(() => null),
      $.process.run(LANGUAGE, { timeoutMs: 10_000 }).catch(() => null),
      ownVersion($),
    ])
    l = lang((g?.stdout ?? '').trim())
    if (r?.exitCode === 3) snap = empty({ code: 'noBuddy' }, l)
    else if (r?.exitCode === 4) snap = empty({ code: 'noProgram' }, l)
    else if (r?.exitCode === 0) snap = fromBoard(JSON.parse(r.stdout) as Board, l, fallbackProject, pv)
  } catch {
    snap = null
  }
  wait = Math.min(AT_MOST_MS, Math.max(EVERY_MS, 10 * ((await $.clock.now()) - began)))
  // With no answer the panel keeps what it showed, marked as not updated; only one that never had an answer says it failed.
  await update($, snapshot, was => snap ?? (was && was.error?.code !== 'noAnswer' ? { ...was, stale: true } : empty({ code: 'noAnswer' }, l)))
  if (snap && !snap.error) await update($, fold, f => foldOf(f, snap.waits))
}

// One query of the board at a time, whoever asks: asked while one runs, the caller gets that one. A press of the check button is kept and asked
// when it ends, since the running query may not be a check. When it ends, the next one is counted from there.
let running: Promise<void> | null = null
let checkWaits = false
function refresh($: EngineInterface, find = FIND): Promise<void> {
  if (running) {
    checkWaits ||= find === CHECK
    return running
  }
  running = (async () => {
    try {
      await query($, find)
      while (checkWaits) {
        checkWaits = false
        await query($, CHECK)
      }
    } finally {
      running = null
      if (tick) schedule($)
    }
  })()
  return running
}

async function openBoard($: EngineInterface): Promise<void> {
  const s = await read($, snapshot)
  const w = TEXT[s?.lang ?? 'en']
  try {
    const r = await $.process.run(OPEN, { timeoutMs: 60_000 })
    if (r.exitCode !== 0) void $.ui.toast(r.exitCode === 3 ? w.noBuddy : w.noPage)
  } catch {
    void $.ui.toast(w.noPage)
  }
}

// Only the pane the surface shows: closed, it is not listed; behind another tab or waiting undrawn, it says so (`$.ui.panes`, the engine's record).
// A Claude Code without that call, or one that does not answer it, goes on refreshing as before.
async function isShown($: EngineInterface): Promise<boolean> {
  try {
    return (await $.ui.panes()).some(p => p.id === PANE && p.isShown && p.isPlaced)
  } catch {
    return true
  }
}

// The refresh while the panel is shown. A reload of the mod runs `register` again in a fresh copy (its old timer stops) and may or may not raise
// `session.start` again, so the timer is also started from the first thing the panel does (a command, a drawing): `ensure` starts it when
// this copy has none, `schedule` always replaces it, so there is never more than one.
let tick: { cancel: () => void } | null = null
let away = false   // the last tick found the panel not shown: its next drawing asks at once
function schedule($: EngineInterface): void {
  tick?.cancel()
  tick = $.clock.after(wait, async () => {
    away = !(await isShown($))
    if (away) schedule($)
    else await refresh($)
  })
}
function ensure($: EngineInterface): void {
  if (!tick) schedule($)
}

// One name and one figure: the name wraps and the figure stays on its right, whole.
function pair(Box: any, Text: any, key: string, name: any, figure: string) {
  return (
    <Box key={key} flexDirection="row" justifyContent="space-between" columnGap={1}>
      <Box flexShrink={1}>{name}</Box>
      {figure !== '' && <Box flexShrink={0}><Text dimColor>{figure}</Text></Box>}
    </Box>
  )
}

export const register: Register = on => {
  // The panel opens by itself only in a Buddy project (the owner, 2026-11-23): the board is read first, and where it says there is no Buddy
  // nothing opens and nothing refreshes; /buddy-panel still opens it and says so.
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    fallbackProject = e.cwd ? e.cwd.replace(/[\\/]+$/, '').split(/[\\/]/).pop() ?? '' : ''
    await update($, numbers, () => false)
    await $.command.register({ name: 'buddy-panel', description: 'Show what Buddy is building and what waits for you in a panel' })
    void (async () => {
      await refresh($)
      if ((await read($, snapshot))?.error?.code === 'noBuddy') return
      schedule($)
      void $.ui.open({ id: PANE, title: TITLE })
    })()
    return started
  })

  on('command.run', { command: 'buddy-panel' }, async $ => {
    ensure($)
    await update($, numbers, () => false)
    away = false   // this command reads the board itself, so the drawing its open raises does not ask a second time
    await $.ui.open({ id: PANE, title: TITLE })
    await refresh($)
    return { text: TEXT[(await read($, snapshot))?.lang ?? 'en'].opened }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const rows = barRows(e.surface)
    const over = (section: string) => rule(Box, Text, e.surface, `line-${section}`)
    ensure($)
    // Shown again after a tick that skipped it: ask now and count the wait from here. Asked from a timer, since a drawing may not write
    // state; `away` is already false when the answer redraws the pane, so this does not loop.
    if (away && (await isShown($))) {
      away = false
      schedule($)
      $.clock.after(0, () => refresh($))
    }
    const s = await read($, snapshot)
    const fill = (text: string) => $.prompt.fill({ text, mode: 'replace' })

    if (!s) return <Text dimColor>{TEXT.en.reading}</Text>
    const l = s.lang
    const w = TEXT[l]
    if (s.error) {
      return (
        <Box flexDirection="column" gap={1}>
          <Text>{w[s.error.code]}</Text>
          <Button key="refresh" onPress={() => refresh($)}>{w.refresh}</Button>
        </Box>
      )
    }
    const f = await read($, fold) as Fold | null
    const open = !!f?.open
    const opened = f?.opened ?? []
    const unfolded = await read($, numbers)
    // Keyed by the change (its ref), not its place: a surface keeps the focus ring on the key across a redraw, so a line that leaves or arrives must not move it to another change.
    const button = (it: Waiting, n: string, key = `ask-${it.kind}-${it.ref ?? n}`) => (
      <Button key={key} label={askLabel(it, l)} variant="primary" onPress={() => fill(ask(it, l))}>
        {w.act[actOf(it)]}
      </Button>
    )
    // Each line with its button, as the board gives it.
    const line = (it: Waiting, n: string, key?: string) => (
      <Box key={`w-${n}`} flexDirection="column">
        <Text>{cut(shown(it.text, l))}</Text>
        {button(it, n, key)}
      </Box>
    )
    const waits = s.waits
    const long = isLong(waits)
    const toggle = (id: string) => update($, fold, was => {
      const now = was ?? foldOf(null, waits)
      return { ...now, opened: now.opened.includes(id) ? now.opened.filter(x => x !== id) : [...now.opened, id] }
    })
    // A change: its name and how many decisions it holds; open, its decisions and its buttons. With little waiting every change is open.
    const change = (c: Change) => {
      const isOpen = !long || opened.includes(c.id)
      const figure = [c.decisions ? w.decisionsN(c.decisions) : '', c.unfinished ? w.unfinished : ''].filter(Boolean).join(' · ')
      return (
        <Box key={`g-${c.id}`} flexDirection="column" paddingLeft={2}>
          {pair(Box, Text, `h-${c.id}`, <Text>{c.title}</Text>, figure)}
          {long && <Button key={`open-${c.id}`} label={cut(`${isOpen ? w.hide : w.see}: ${c.title}`, 30)} onPress={() => toggle(c.id)}>{isOpen ? w.hide : w.see}</Button>}
          {isOpen && <Box flexDirection="column" paddingLeft={2}>{c.lines.map((it, i) => line(it, `${c.id}-${i}`))}</Box>}
        </Box>
      )
    }
    const idle = s.current.length === 0 && !s.next && !s.discovery
    const figures = (title: string, rows: [string, string][], tag: string) => rows.length > 0 && (
      <Box flexDirection="column">
        <Text bold>{title}</Text>
        {rows.map(([name, figure], i) => pair(Box, Text, `${tag}-${i}`, <Text>{name}</Text>, figure))}
      </Box>
    )

    return (
      <Box flexDirection="column" gap={1}>
        {s.projectName && <Text dimColor bold>{s.projectName}</Text>}

        {over('waits')}
        <Box flexDirection="column" gap={1}>
          <Text bold>{waits.changes ? w.headline(waits.changes) : w.waits}</Text>
          {waits.things === 0 && <Text dimColor>{w.nothingWaits}</Text>}
          {/* What stops the work and the questions go first, each with its button. */}
          {waits.first.map((it, i) => line(it, `first-${i}`, it.kind === 'accept' ? `ask-stop-${it.ref}` : undefined))}
          {waits.groups.map(g => (
            <Box key={`m-${g.id ?? 'none'}`} flexDirection="column">
              {pair(Box, Text, `mh-${g.id ?? 'none'}`, <Text bold>{g.title ?? w.loose}</Text>, w.changesN(g.n))}
              {g.decisions > 0 && <Text dimColor>{w.inside(g.decisions)}</Text>}
              {g.button && button(g.button, 'outside')}
              {(!long || open) && g.changes.map(change)}
            </Box>
          ))}
          {long && !open && waits.also.length > 0 && <Text dimColor>{alsoText(waits, l)}</Text>}
          {(!long || open) && waits.others.map((it, i) => line(it, `other-${i}`))}
          {long && (waits.groups.length > 0 || waits.others.length > 0) && (
            <Button key="fold" onPress={() => update($, fold, was => ({ ...(was ?? foldOf(null, waits)), open: !was?.open }))}>{open ? w.fold : w.unfold}</Button>
          )}
        </Box>

        {s.milestone && over('milestone')}
        {s.milestone && (
          <Box flexDirection="column">
            <Text>
              <Text bold>{w.milestone}: </Text>{s.milestone.title}
            </Text>
            {(c => bar(Box, rows, GROUPS.map(k => ({ key: `m-${k}`, color: COLOR[k], width: c[k] }))))(shares(s.milestone.groups))}
            <Text>{milestoneText(s.milestone.stages, l)}</Text>
          </Box>
        )}

        {over('now')}
        {idle ? (
          <Text dimColor>{idleText(s.untried, l)}</Text>
        ) : (
          <Box flexDirection="column" gap={1}>
            <Box flexDirection="column">
              <Text bold>{w.now}</Text>
              {s.current.length === 0 && <Text dimColor>{s.discovery ? w.discovering(s.discovery) : w.idle}</Text>}
              {s.current.map(c => (
                <Box key={`c-${c.id}`} flexDirection="column">
                  {What({ it: c, $e: { Box, Text, rows }, l })}
                </Box>
              ))}
            </Box>
            <Box flexDirection="column">
              <Text bold>{w.next}</Text>
              {s.next ? What({ it: s.next, $e: { Box, Text, rows }, l }) : <Text dimColor>{w.queue}</Text>}
            </Box>
            {s.untried && <Text dimColor>{untriedText(s.untried, l)}</Text>}
          </Box>
        )}

        {s.numbers && over('numbers')}
        {s.numbers && (
          <Box flexDirection="column">
            <Button key="numbers" onPress={() => update($, numbers, v => !v)}>{unfolded ? w.numbersHide : w.numbers}</Button>
            {unfolded && figures(w.rework, s.numbers.rework, 'rw')}
            {unfolded && figures(w.checks, s.numbers.checks, 'ct')}
          </Box>
        )}

        {over('foot')}
        <Box flexDirection="row" flexWrap="wrap" columnGap={1}>
          <Button key="refresh" onPress={() => refresh($)}>{w.refresh}</Button>
          <Button key="page" onPress={() => openBoard($)}>{w.page}</Button>
          {!s.stale && <Box flexShrink={0}><Text dimColor>{clock(s.at, l)}</Text></Box>}
        </Box>
        {s.stale && <Text color="warning">{clock(s.at, l)} · {w.stale}</Text>}
        {s.library && <Text dimColor>{s.library}</Text>}
        {(s.version || s.panel) && (
          <Box flexDirection="column">
            {s.version && <Text dimColor>{s.version}</Text>}
            {s.panel && <Text dimColor>{s.panel}</Text>}
            {s.version && <Button key="check" onPress={() => refresh($, CHECK)}>{w.check}</Button>}
          </Box>
        )}
      </Box>
    )
  })
}
