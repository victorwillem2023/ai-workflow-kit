export const KIT_TESTS: string[];
export const KIT_MACHINERY: string[];
export const KIT_SETTINGS: string[];
export function testPlan(o: {
  whole: boolean; unknown: boolean; reached: string[]; allTests: string[]; changed: string[]; forced: boolean; skipKit?: boolean;
  matches: (f: string, globs: string[]) => boolean; kitTests?: string[]; kitMachinery?: string[]; suite?: boolean;
}): { mode: 'suite' | 'files' | 'none'; files: string[]; whole: boolean; kit?: boolean; note: string };
export const GATE_SETTINGS: string[];
export function gateOnlySettings(before: string | null | undefined, after: string | null | undefined, keys?: string[]): string[] | null;
