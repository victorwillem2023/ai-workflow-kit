import type { Seam } from './seams.mjs';
export interface Contract { test: string; rule: string | null; seam: string | null; kinds: string[]; checked: string[]; skipped: { kind: string; why: string }[]; missing: string[]; problems: string[] }
export function isContract(f: string): boolean;
export function kindsOf(seam: Seam, paths: string[], isTest?: (f: string) => boolean): { name: string; files: string[] }[];
export function reachOf(imports: Map<string, string[]>, test: string): Set<string>;
export function ruleOf(text: string): string | null;
export function contractsOf(graph: { files: Map<string, string>; imports: Map<string, string[]> }, seams?: Seam[], isTest?: (f: string) => boolean): { results: Contract[]; loose: string[]; uncovered: string[]; lumped: string[] };
export function contractProblems(found: { results: Contract[] }): string[];
export function contractRows(found: { results: Contract[] }): string;
