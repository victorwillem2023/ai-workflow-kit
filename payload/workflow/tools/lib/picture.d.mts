export function partOf(file: string): string;
export function partName(part: string, own?: Record<string, string>): string;
export function extendsOf(line: string | null | undefined): { seam: string; kind: string | null; fresh?: boolean } | null;
export interface PictureInput {
  files?: string[]; imports?: Map<string, string[]>; changed?: string[]; fresh?: string[];
  links?: { from: string; to: string }[]; wrong?: { file: string; target: string; rule: string; why?: string }[];
  seam?: { name: string; kinds?: string[]; kind?: string | null; fresh?: boolean; part?: string; home?: string } | null;
  hot?: { file: string; changes?: number; lines?: number; max?: number }[]; names?: Record<string, string>; most?: number;
  /** the change's files outside the app (a script, a test, a doc): named when nothing in the app changes */
  others?: string[];
  /** the app's files the change deletes: their part counts as changed */
  gone?: string[];
  /** flowSteps() of the flow page that names the touched files: its steps are drawn, the changed ones marked */
  flow?: FlowSteps | null;
  /** as built: the files the plan named */
  planned?: string[] | null;
}
export interface FlowSteps { title: string; part?: string; jobs: { name: string; homes: string[]; ends: string[] }[] }
export function flowSteps(text: string | null | undefined): FlowSteps;
export function names(file: string, path: string): boolean;
export function stepOf(jobs: FlowSteps['jobs'], file: string, isNew?: boolean): number;
export interface Verdict { word: 'Fits' | 'Watch'; text: string }
export function changePicture(input?: PictureInput): { mermaid: string | null; verdict: Verdict | null; inside: { title: string; mermaid: string } | null; line: string | null; facts: string[]; touched: string[]; shown: string[]; compared?: boolean };
export function appPicture(input?: { files?: string[]; imports?: Map<string, string[]>; seams?: { name: string; kinds?: string[]; part?: string }[]; rules?: { name: string; why?: string }[]; wrong?: { file: string; target: string; rule: string }[]; hot?: { file: string; changes: number }[]; names?: Record<string, string>; does?: Record<string, string>; most?: number; keep?: string[] }): { mermaid: string; facts: string[]; ids: Record<string, string> };
export function partPage(input: { part: string; files?: string[]; imports?: Map<string, string[]>; names?: Record<string, string>; does?: Record<string, string>; flows?: (FlowSteps & { slug: string })[]; hot?: { file: string; changes: number }[]; most?: number }): string;
export function appPage(input: { mermaid: string; facts: string[] }): string;
export function picturePage(input: { topic: string; built?: boolean; compared?: boolean; mermaid: string | null; inside?: { title: string; mermaid: string } | null; verdict?: Verdict | null; facts: string[]; files?: { path: string; fresh?: boolean; gone?: boolean }[]; diffstat?: Map<string, string> }): string;
