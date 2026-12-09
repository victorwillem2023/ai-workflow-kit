export interface Skip { at: string; card: number; part: string | null; reason: string }
export const FILE: string;
export function parseSkips(text: string): Skip[];
export function skipOf(skips: Skip[], card: number | string): Skip | null;
export function recentSkips(skips: Skip[], opts?: { days?: number; now?: Date }): Skip[];
export function readSkips(root: string): Skip[];
export function addSkip(root: string, skip: { card: number | string; part?: string | null; reason: string; at?: Date }): void;
export function parseSeen(text: string): { at: string; part: string; card: number | null }[];
export function partKey(part: unknown): string;
export function quietParts(seen: { at: string; part: string; card?: number | null }[], records: { at: string; type?: string | null; areas?: string[]; files?: string[]; cards?: number[]; topic?: string }[], o?: { health?: string }): Set<string>;
export function readSeen(root: string): { at: string; part: string }[];
export function addShortRound(root: string, o: { part: string; at?: Date }): boolean;
export const MAX_SKIPS: number;
type ShipRecord = { at: string; type?: string | null; areas?: string[]; files?: string[]; cards?: number[]; topic?: string };
export function skipsSinceLook(text: string, part: string, records?: ShipRecord[], o?: { health?: string }): Skip[];
export function readSkipsSinceLook(root: string, part: string, records?: ShipRecord[], o?: { health?: string }): Skip[];
