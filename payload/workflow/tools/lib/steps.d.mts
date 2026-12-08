import type { Compared, Parse, Words } from './codereader.mjs';
export type FnState = 'new' | 'changed' | 'moved' | 'movedChanged' | 'removed';
export interface FileSteps {
  fns: { key: string; title: string; st: FnState; from?: string }[];
  order: { key: string; title: string; st: FnState; steps: Compared[]; more: number; changed: number; total: number; gone: string[]; quiet: boolean } | null;
  moved: { from: string; same: number; changed: string[] }[];
  /** how many of its functions went to each other file */
  movedOut: { to: string; n: number }[];
  /** the reader could not read it before or now */
  unread: boolean;
}
/** Each file's functions against before, with where the code that left a file went. */
export function changeSteps(parse: Parse | null, files: { path: string; was: string | null; now: string | null }[], words: Partial<Words>): Record<string, FileSteps>;
/** Who imports each file. */
export function importersOf(imports: Map<string, string[]>): Map<string, string[]>;
/** The import chain through the most changed files (two at least), led in from a screen; null when there is none. */
export function wayThrough(imports: Map<string, string[]>, changed: Set<string>, screen: (f: string) => boolean, opts?: { depth?: number; budget?: number }): { path: string; changed: boolean }[] | null;
/** The screens that reach a file, the files that import it and those it imports. */
export function leaning(file: string, imports: Map<string, string[]>, up: Map<string, string[]>, screen: (f: string) => boolean, max?: number): { seen: string[]; askedBy: string[]; asks: string[] };
