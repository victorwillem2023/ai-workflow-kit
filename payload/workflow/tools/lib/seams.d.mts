export interface Seam { name: string; interface?: string | null; implementations?: string[]; asks?: string[]; values?: string[]; flags?: string[]; door?: string; within?: string[]; files?: string[] }
export function asksOf(seam: Seam): string[];
export function ownFiles(seam: Seam): string[];
export function seamRatchets(seams?: Seam[], opts?: { within?: string[]; tests?: string | null }): { name: string; include: string[]; exclude: string[]; patterns: string[] }[];
export function doorRules(seams?: Seam[], opts?: { tests?: string | null }): { name: string; from: string; except: string[]; forbid: string[]; allow: string[] }[];
export function seamFlows(seams?: Seam[], flows?: Record<string, unknown> | null): Record<string, { files: string[]; values: string[]; flags: string[] } | unknown>;
export function seamTrend(counts: Record<string, number>, baseline?: Record<string, number>): { name: string; now: number; was: number | null; way: 'up' | 'down' | 'same' | 'new' }[];
export function proposeSeams(kinds: { field?: string; values: string[]; checks: { file: string; shared: boolean }[] }[], seams?: Seam[], opts?: { most?: number }): { name: string; values: string[]; steps: number; adds: boolean; entry: Seam }[];
export function sharedNames(seams?: Seam[]): string[];
export function workPerCard(records: { files: string[]; added?: string[] }[], isSource: (f: string) => boolean, opts?: { last?: number }): { cards: number; median: number; added: number | null; addedOf: number } | null;
