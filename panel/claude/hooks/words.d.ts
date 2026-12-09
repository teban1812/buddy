export const ES: [RegExp, string | ((...m: string[]) => string)][]
export function es(text: string): string
export type Lang = 'en' | 'es'
export function lang(code: unknown): Lang
export const TEXT: Record<Lang, any>
export function shown(text: string, code: unknown): string
export function actOf(w: { kind: string; text: string; ref?: string | null }): string
export type Groups = { done: number; owner: number; agent: number; define: number }
export const GROUPS: (keyof Groups)[]
type Line = { kind: string; text: string; ref?: string | null; under?: Line[] }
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
export function groupsOf(m: { groups?: Groups; changes: { accepted: number; total: number } }): Groups
