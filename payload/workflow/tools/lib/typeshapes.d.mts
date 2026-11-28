export function typeShapes(text: string): Record<string, number>;
export function shapeEntries(shapes?: string[], seams?: { interface?: string | null }[]): string[];
export function grownShapes(counts: Record<string, number>, baseline?: Record<string, number> | null): { name: string; was: number; now: number }[];
export function newShapes(counts: Record<string, number>, baseline?: Record<string, number> | null): { name: string; now: number }[];
export function optionalCounts(files: Map<string, string>, entries?: string[]): { counts: Record<string, number>; missing: string[] };
