export interface Place { file: string; line: number; name?: string; value?: string }
export function repeatedRules(files: Map<string, string>): { what: string; value: string; places: Place[] }[];
export function lookAlikes(files: Map<string, string>, options?: { minLines?: number; min?: number; max?: number }): { a: { file: string; name: string; line: number }; b: { file: string; name: string; line: number }; alike: number }[];
export function addedRanges(diff: string | null | undefined): Map<string, Set<number>>;
type Spot = { file: string; line: number; name?: string };
export function reuseFindings(files: Map<string, string>, added: Map<string, Set<number>>, o?: { minLines?: number; min?: number; max?: number; keep?: (x: { what: string; fresh: Spot; home: Spot }) => unknown }): { what: string; fresh: Spot; home: Spot }[];
export function reuseFails(found: { what: string; fresh: Spot; home: Spot }[]): string[];
export function withoutOwnHome<T extends { fresh: Spot }>(found: T[], readText: (file: string) => string | null): T[];
