export function partOf(file: string): string;
export function extendsOf(line: string | null | undefined): { seam: string; kind: string | null; fresh?: boolean } | null;
export interface PictureInput {
  files?: string[]; imports?: Map<string, string[]>; changed?: string[]; fresh?: string[];
  links?: { from: string; to: string }[]; wrong?: { file: string; target: string; rule: string; why?: string }[];
  seam?: { name: string; kinds?: string[]; kind?: string | null; fresh?: boolean; part?: string } | null;
  hot?: { file: string; changes?: number; lines?: number; max?: number }[]; names?: Record<string, string>; most?: number;
}
export function changePicture(input?: PictureInput): { mermaid: string; facts: string[]; touched: string[]; shown: string[] };
export function appPicture(input?: { files?: string[]; imports?: Map<string, string[]>; seams?: { name: string; kinds?: string[]; part?: string }[]; rules?: { name: string; why?: string }[]; wrong?: { file: string; target: string; rule: string }[]; hot?: { file: string; changes: number }[]; names?: Record<string, string>; most?: number }): { mermaid: string; facts: string[] };
export function appPage(input: { mermaid: string; facts: string[] }): string;
export function picturePage(input: { topic: string; built?: boolean; mermaid: string; facts: string[]; files?: { path: string; fresh?: boolean }[]; diffstat?: Map<string, string> }): string;
