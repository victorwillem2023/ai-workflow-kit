export interface Module { name: string; path: string | string[]; tier?: number; door?: string; uses?: string[]; owns?: (string | { rule: string; patterns?: string[] | string })[]; about?: string }
export interface ModuleMap { list?: Module[]; packages?: { name: string; usedBy?: string[]; types?: string[] }[]; wiring?: string[] }
export interface ModuleViolation { rule: string; file: string; target: string; key: string; from: string; to: string; why: 'uses' | 'door' | 'package' }
export function moduleOf(file: string, list?: Module[]): Module | null;
export function mapProblems(map: ModuleMap | null | undefined): string[];
export function mapLoops(list?: Module[]): string[][];
export function sccs(g: Map<string, string[]>): string[][];
export function moduleViolations(graph: { files: Map<string, unknown>; imports: Map<string, string[]>; uses?: Map<string, string[]>; typeUses?: Map<string, Set<string>>; lazyUses?: Map<string, Set<string>> }, map: ModuleMap | null | undefined, opts?: { isTest?: (f: string) => boolean }): ModuleViolation[];
export function moduleLine(v: ModuleViolation, map?: ModuleMap | null): string;
export function draftMap(graph: { files: Map<string, unknown>; imports: Map<string, string[]> }, opts?: { roots?: string[]; depth?: number; isTest?: (f: string) => boolean }): { list: (Module & { uses: string[]; tier: number; path: string })[]; loops: string[][]; files: Record<string, number> };
export function whereLines(file: string, map: ModuleMap | null | undefined): string[];
export function ownsRatchets(map: ModuleMap | null | undefined, opts?: { within?: string[]; tests?: string | null; files?: Iterable<string> | null }): { name: string; include: string[]; exclude: string[]; patterns: string[] }[];
export function ownsText(o: string | { rule: string }): string;
export function shapeProblems(map: ModuleMap | null | undefined, files?: Iterable<string>, opts?: { isTest?: (f: string) => boolean }): string[];
export function shapeLine(key: string, map?: ModuleMap | null): string;
export function namedTest(file: string): boolean;
export const NOTE_START: string;
export const NOTE_END: string;
export function moduleFolders(map: ModuleMap | null | undefined): { module: Module; folder: string }[];
export function moduleNote(m: Module, map?: ModuleMap | null): string;
export function withModuleNote(text: string | null, m: Module, map: ModuleMap | null | undefined, folder: string): string;
export function staleNotes(map: ModuleMap | null | undefined, read: (file: string) => string | null): { module: Module; folder: string; file: string }[];
