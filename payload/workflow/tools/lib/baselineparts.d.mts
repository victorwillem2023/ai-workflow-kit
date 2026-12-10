export const PARTS: Record<string, string[]>;
export function takeParts(text: string | undefined): { parts?: Set<string>; error?: string };
export function withParts(baseline: Record<string, unknown>, next: Record<string, unknown>, parts: Set<string>): Record<string, unknown>;
export function unrecorded(baseline: Record<string, unknown>, next: Record<string, unknown>, key?: (line: string) => string): { part: string; line: string }[];
