export interface Skip { at: string; card: number; part: string | null; reason: string }
export const FILE: string;
export function parseSkips(text: string): Skip[];
export function skipOf(skips: Skip[], card: number | string): Skip | null;
export function recentSkips(skips: Skip[], opts?: { days?: number; now?: Date }): Skip[];
export function readSkips(root: string): Skip[];
export function addSkip(root: string, skip: { card: number | string; part?: string | null; reason: string; at?: Date }): void;
