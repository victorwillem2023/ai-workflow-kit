export type Line = [' ' | '+' | '-', string];
export function parsePatch(text: string, paths: string[]): Record<string, Line[] | null>;
export interface Finding { n: number; text: string; path: string | null; line: number | null }
export function findingsOf(text: string | null | undefined, paths: string[]): Finding[];
export interface Verdict { word: 'Fits' | 'Watch'; text: string }
export function planPageHtml(input: { topic: string; verdict?: Verdict | null; intro?: string; mermaid?: string | null; inside?: { title: string; mermaid: string } | null; facts?: string[]; files?: { path: string; fresh?: boolean; gone?: boolean }[] }): string;
export interface ChangeNode { id: string; path: string; part: string; kind: 'added' | 'changed' | 'removed' | 'affected'; added: number; removed: number; unplanned?: boolean; lines: Line[] | null }
export interface ChangeData {
  topic: string; verdict?: Verdict | null; totals?: { files: number; added: number; removed: number }; skipped?: number;
  parts?: { part: string; name: string }[]; nodes?: ChangeNode[]; links?: { from: string; to: string; bad: { rule: string; why?: string } | null }[];
  findings?: { n: number; text: string; id: string | null; line: number | null }[];
}
export function changePageHtml(data: ChangeData): string;
/** Text made safe for HTML. */
export function esc(s: unknown): string;
/** Data as JSON that is safe inside a script element. */
export function json(v: unknown): string;
/** A standalone page: its own style and script, nothing loaded from anywhere. */
export function shell(title: string, css: string, body: string, script?: string): string;
