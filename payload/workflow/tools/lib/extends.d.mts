import type { Seam } from './seams.mjs';
export function extendsLineOf(spec: string): string | null;
export function interfaceLineOf(spec: string): string | null;
export function extendsProblems(specs: [string, string][], opts?: { seams?: Seam[]; kinds?: (seam: Seam, newKind: string) => number }): { fails: string[]; advice: string[] };
