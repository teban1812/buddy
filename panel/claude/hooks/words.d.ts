export const ES: [RegExp, string | ((...m: string[]) => string)][]
export function es(text: string): string
export type Lang = 'en' | 'es'
export function lang(code: unknown): Lang
export const TEXT: Record<Lang, any>
export function shown(text: string, code: unknown): string
export function actOf(w: { kind: string; text: string; ref?: string | null; count?: number }): string
export type Groups = { done: number; owner: number; agent: number; define: number }
export const GROUPS: (keyof Groups)[]
type Line = { kind: string; text: string; ref?: string | null; count?: number; under?: Line[] }
export const FOLD_AT: number
export const KINDS: string[]
export function kindOf(w: Line): string
export function byKind<T extends Line>(ws: T[]): { kind: string; lines: T[]; n: number }[]
export function countOf(w: Line): number
export function isLong(ws: Line[]): boolean
export function heldOf<T extends Line>(ws: T[]): T[]
export type Fold = { open: boolean; keys: string[] }
export function foldOf(was: Fold | null | undefined, ws: Line[]): Fold
export function summaryOf(ws: Line[], l: Lang): string
export function headOf(g: { kind: string; n: number }, l: Lang): string
export type Stages = { spec: number; dev: number; built: number; done: number; total: number }
type Ms = { stages?: Stages; groups?: Groups; changes: { accepted: number; total: number } }
export function stagesOf(m: Ms): Stages
export function groupsOf(m: Ms): Groups
export const STAGE_WORDS: Record<Lang, any>
export function stagesText(s: Stages, l?: Lang): string
export const TIME_WORDS: Record<Lang, any>
export function checksText(t: unknown, l?: Lang): string
export function checksLine(m: { check_times?: unknown } | null | undefined, l: Lang): string
export function changeChecksOf(b: { slices?: { milestone?: string | null; change?: string | null; status?: string; title: string; check_times?: unknown }[] }, m: { id: string }, l: Lang): string[]
export const REWORK_WORDS: Record<Lang, any>
export function reworkText(r: unknown, l?: Lang): string
export function reworkLine(m: { rework?: unknown } | null | undefined, l: Lang): string
export const UNTRIED_WORDS: Record<Lang, any>
export function untriedText(u: { count: number; limit: number }, l?: Lang): string
export function untriedLine(b: { untried?: { count: number; limit: number } } | null | undefined, l: Lang): string
export function versionLine(b: { version?: unknown } | null | undefined, l: Lang): string
export function libraryLine(b: { follows?: unknown } | null | undefined, l: Lang): string
