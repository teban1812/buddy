export const ES: [RegExp, string | ((...m: string[]) => string)][]
export function es(text: string): string
export type Lang = 'en' | 'es'
export function lang(code: unknown): Lang
export const TEXT: Record<Lang, any>
export function shown(text: string, code: unknown): string
export function actOf(w: { kind: string; text: string; ref?: string | null; count?: number }): string
export type Groups = { done: number; owner: number; agent: number; define: number }
export const GROUPS: (keyof Groups)[]
export type Line = { kind: string; text: string; ref: string | null; count?: number; stops?: boolean }
export type Change = { id: string; title: string; unfinished: boolean; decisions: number; lines: Line[] }
export type Group = { id: string | null; title: string | null; n: number; decisions: number; button: Line | null; changes: Change[] }
export type Waits = { changes: number; things: number; groups: Group[]; first: Line[]; others: Line[]; also: { k: string; n: number }[]; keys: string[] }
export const FOLD_AT: number
export function waitsOf(b: { view?: unknown; waiting?: unknown; slices?: unknown; milestones?: unknown }): Waits
export function isLong(waits: Waits): boolean
export type Fold = { open: boolean; opened: string[]; keys: string[] }
export function foldOf(was: Fold | null | undefined, waits: Waits): Fold
export function alsoText(waits: Waits, l: Lang): string
export type Stages = { spec: number; dev: number; built: number; done: number; total: number }
type Ms = { stages?: Stages; groups?: Groups; changes: { accepted: number; total: number } }
export function stagesOf(m: Ms): Stages
export function groupsOf(m: Ms): Groups
export const STAGE_WORDS: Record<Lang, any>
export function milestoneText(s: Stages, l?: Lang): string
export const REWORK_WORDS: Record<Lang, any>
export type Numbers = { rework: [string, string][]; checks: [string, string][] }
export function numbersOf(b: { slices?: unknown }, m: { id: string; rework?: unknown; check_times?: unknown } | null | undefined, l: Lang): Numbers | null
export const UNTRIED_WORDS: Record<Lang, any>
export function untriedText(u: { count: number; limit: number }, l?: Lang): string
export type Untried = { count: number; limit: number }
export function untriedOf(b: { untried?: Untried } | null | undefined): Untried | null
export function idleText(u: Untried | null | undefined, l: Lang): string
export function versionLine(b: { version?: unknown } | null | undefined, l: Lang): string
export function panelVersionLine(b: { version?: unknown } | null | undefined, running: string, l: Lang): string
export function libraryLine(b: { follows?: unknown } | null | undefined, l: Lang): string
