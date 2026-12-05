export interface StaleRef { doc: string; line: number; ref: string }
export function findStaleRefs(docs: Map<string, string>, exists: (path: string) => boolean, npmScripts: Iterable<string>, opts?: { roots?: string[]; tracked?: Iterable<string> | null }): StaleRef[];
export function staleKey(s: StaleRef): string;
export function newStaleRefs(all: StaleRef[], baselineKeys: string[]): StaleRef[];
export function commentRefs(files: Map<string, string>, exists: (path: string) => boolean, roots?: string[]): { doc: string; line: number; ref: string }[];
export function placesOf(ref: string, file: string, roots?: string[]): string[];
