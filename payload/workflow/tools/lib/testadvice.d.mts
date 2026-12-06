export function sourceRoots(config: { untested?: { include?: string[] }; size?: { include?: string[] } }): string[];
export function sourceReads(text: string, lines: Set<number>, roots: string[]): { line: number; text: string }[];
export function testCount(text: string): number;
export function joinFileFor(file: string, o: { imports: Map<string, string[]>; tests: string[]; isSource: (f: string) => boolean }): string | null;
export function sentenceAsserts(text: string, lines: Set<number>): { line: number; said: string }[];
export function testAdvice(o: {
  tests: Map<string, string>;
  added: Map<string, Set<number>>;
  fresh: string[];
  imports: Map<string, string[]>;
  isSource: (f: string) => boolean;
  roots: string[];
  prototype: boolean;
}): string[];
export function testAndSource(config: { tests: string; code?: string[]; size?: { include?: string[] }; skipFiles?: string[] }): { isTest: (f: string) => boolean; isSource: (f: string) => boolean };
export function sourceReaders(tests: Map<string, string>, roots: string[]): { file: string; lines: number }[];
export function testsAdded(patch: string, isTest: (f: string) => boolean): { commits: number; files: number; tests: number };
