// What the panel keeps: the last reading of Buddy's board, cut to what the panel shows.
// `text` is what the board says in English; the panel shows it in Spanish (words.js) and asks Buddy with `ref`.
export type Waiting = { kind: string; text: string; ref: string | null; count?: number; stops?: boolean }
// What waits, change by change (hooks/words.js waitsOf): the changes grouped by milestone (`id` null: of no milestone) with their decisions inside, what stops the
// work and the questions (`first`), the other lines of no change, and their names and numbers (`also`).
export type Change = { id: string; title: string; unfinished: boolean; decisions: number; lines: Waiting[] }
export type Group = { id: string | null; title: string | null; n: number; decisions: number; button: Waiting | null; changes: Change[] }
export type Waits = { changes: number; things: number; groups: Group[]; first: Waiting[]; others: Waiting[]; also: { k: string; n: number }[]; keys: string[] }
// A change, or a piece of one with its change's title and its place; its tasks done out of how many; its state when it comes next.
// `label` is set when it is not a change: a hito that comes next.
export type Item = { id: string; title: string; label?: string; of: { title: string; n: number; total: number } | null; done: number; total: number; status: string }
// The open milestone: its changes in the board's four stages (`stages`, with how many are counted), and the same counts as the colours of the board page's bar (`groups`).
export type Milestone = { id: string; title: string; stages: { spec: number; dev: number; built: number; done: number; total: number }; groups: { done: number; owner: number; agent: number; define: number } }
export type Snapshot = {
  at: string
  lang: 'en' | 'es'
  projectName?: string
  current: Item[]
  // The stage of discovering the product (1 to 3) while nothing is being built, or null.
  discovery?: 1 | 2 | 3 | null
  next: Item | null
  milestone: Milestone | null
  waits: Waits
  // How many delivered changes wait to be tried and the project's limit (null when none waits).
  untried?: { count: number; limit: number } | null
  // The open milestone's rework and check times as rows of name and figure, worded in the panel's language (null without any).
  numbers?: { rework: [string, string][]; checks: [string, string][] } | null
  // The board did not answer the last time it was asked: what is shown is the last answer, of `at`.
  stale?: boolean
  // The Buddy whose board this is and whether there is a newer one, worded in the panel's language ('' when that Buddy does not say it).
  version?: string
  // The panel's own installed version and whether a newer published panel tag exists, worded in the panel's language.
  panel?: string
  // The library this project follows, worded the same way ('' without one).
  library?: string
  // What went wrong, as a code the panel words in the person's language; the program's own error text is never shown.
  error: { code: 'noBuddy' | 'noProgram' | 'noAnswer' } | null
}

declare module 'claude-code' {
  interface PluginState {
    'buddy-panel': { snapshot: Shaped<Snapshot | null>; fold: Shaped<{ open: boolean; opened: string[]; keys: string[] } | null>; numbers: Shaped<boolean> }
  }
}
