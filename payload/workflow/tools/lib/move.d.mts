import type { Alias } from './graph.mjs';
export const SCRIPT: RegExp;
export const NOT_YET: RegExp;
export function specsIn(text: string): { start: number; end: number; spec: string }[];
export function planMove(files: Map<string, string>, known: Set<string>, moves: Map<string, string>, opts?: { aliases?: Alias[] }): { texts: Map<string, string>; count: number; problems: string[] };
export function renameJsonPaths(text: string, moves: Map<string, string>, folders?: Map<string, string>, tidy?: (renamed: string, old: string) => string): { text: string; changed: number; globs: string[] };
export function linesNaming(text: string, olds: string[]): string[];
export function planDoor(files: Map<string, string>, known: Set<string>, folder: string, opts?: { aliases?: Alias[]; job?: string | null }): {
  error?: string; door?: string; created?: boolean; text?: string; texts?: Map<string, string>; names?: number; count?: number; left?: string[];
};
