export const NAMES_FILE: string;
export const MAX_NAME_WORDS: number;
export function nameProblem(t: string | null | undefined): string;
export function readNames(text: string | null | undefined): { names: Map<string, string>; problems: string[] };
export function asName(t: string | null | undefined): string;
