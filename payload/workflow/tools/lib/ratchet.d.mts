export interface Ratchet { name: string; include: string[]; exclude?: string[]; patterns: string[]; say?: string }
export function countPatterns(files: Map<string, string>, ratchets?: Ratchet[], isCode?: (file: string) => boolean): Record<string, number>;
export function risen(counts: Record<string, number>, baseline?: Record<string, number>): { name: string; was: number; now: number }[];
