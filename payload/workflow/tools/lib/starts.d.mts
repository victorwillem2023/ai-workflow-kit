export function prefixClaims(text: string): { prefix: string; line: number }[];
export function overlapLines(claims: { file: string; prefix: string; line: number }[], folders: string[], roots: string[], exact?: Record<string, Record<string, unknown>>): string[];
export function mainScreenShown(see?: string): string;
export function criticalOn(phase: string): boolean;
