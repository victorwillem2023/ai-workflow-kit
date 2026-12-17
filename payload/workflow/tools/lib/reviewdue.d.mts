export interface Size { lines: number; files: number }
export function sizeWords(size: Size): string;
export function changeSize(rows: { file: string; lines: number }[]): Size;
export function over(size: Size, at: { lines?: number; files?: number } | null): boolean;
export function securityYes(spec: string | null | undefined): boolean;
export function reviewDue(o: { size: Size; effort?: string | null; label?: boolean; at?: { lines?: number; files?: number } | null; back?: string[]; security?: boolean; sensitive?: string[]; names?: string[]; shared?: string[] }): { due: boolean; why: string[] };
export function reviewLine(result: { due: boolean; why: string[] }, o?: { size: Size; effort?: string | null }): string;
export function outgrewLine(o: { size: Size; at: { lines?: number; files?: number } | null; spec?: boolean; deleted?: string[]; removed?: string[] }): string | null;
