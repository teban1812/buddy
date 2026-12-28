// What the panel keeps: the last reading of Buddy's board, cut to what the panel shows.
// `text` is what the board says in English; the panel shows it in Spanish (words.js) and asks Buddy with `ref`.
export type Waiting = { kind: string; text: string; ref: string | null; count?: number; under?: Waiting[] }
// A change, or a piece of one with its change's title and its place; its tasks done out of how many; its state when it comes next.
// `label` is set when it is not a change: a hito that comes next.
export type Item = { id: string; title: string; label?: string; of: { title: string; n: number; total: number } | null; done: number; total: number; status: string }
// The open milestone: its changes in the board's four stages (`stages`, with how many are counted), and the same counts as the colours of the board page's bar (`groups`).
// `rework`: its rework counted from the records; `checks`: where the time of its checks went, both worded in the panel's language; `changeChecks`: the same for each of its open changes, one line each.
export type Milestone = { id: string; title: string; stages: { spec: number; dev: number; built: number; done: number; total: number }; groups: { done: number; owner: number; agent: number; define: number }; rework?: string; checks?: string; changeChecks?: string[] }
export type Snapshot = {
  at: string
  lang: 'en' | 'es'
  projectName?: string
  current: Item[]
  // The stage of discovering the product (1 to 3) while nothing is being built, or null.
  discovery?: 1 | 2 | 3 | null
  next: Item | null
  milestone: Milestone | null
  waiting: Waiting[]
  // How many delivered changes wait to be tried against the project's limit, worded in the panel's language ('' when none waits).
  untried?: string
  // The Buddy whose board this is and whether there is a newer one, worded in the panel's language ('' when that Buddy does not say it).
  version?: string
  // The library this project follows, worded the same way ('' without one).
  library?: string
  // What went wrong, as a code the panel words in the person's language (`detail` is the program's own text).
  error: { code: 'noBuddy' | 'noProgram' | 'noAnswer'; detail?: string } | null
}

declare module 'claude-code' {
  interface PluginState {
    'buddy-panel': { snapshot: Shaped<Snapshot | null>; fold: Shaped<{ open: boolean; keys: string[] } | null> }
  }
}
