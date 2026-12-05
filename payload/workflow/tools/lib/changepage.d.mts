import type { Sections, stepWords } from './briefsteps.mjs';
export type Line = [' ' | '+' | '-', string];
export function parsePatch(text: string, paths: string[]): Record<string, Line[] | null>;
export interface Finding { n: number; text: string; path: string | null; line: number | null }
export function findingsOf(text: string | null | undefined, paths: string[]): Finding[];
/** A finding for the owner: its first sentence without file, line or tag, and its pill ('No test' for a (tests) tag, else 'Fault'). */
export function findingWords(text: string | null | undefined): { text: string; pill: 'Fault' | 'No test' };
/** What needs the owner's look on the first page, one line each. */
export function looksOf(d: ChangeData & { nodes: ChangeNode[]; links: NonNullable<ChangeData['links']>; findings: NonNullable<ChangeData['findings']>; parts: NonNullable<ChangeData['parts']> }): { pill: string; cls: string; text: string; href: string; id: string | null }[];
export interface Verdict { word: 'Fits' | 'Watch'; text: string }
export function planPageHtml(input: { topic: string; headline?: string | null; verdict?: Verdict | null; line?: { title: string; sub: string; st: 'changed' | 'same' }[]; parts?: { name: string; files: { title: string; st: 'changed' | 'new' | 'removed' }[] }[]; untouched?: string[]; looks?: { pill: string; cls?: string; text: string }[]; mermaid?: string | null; inside?: { title: string; mermaid: string } | null; files?: { title: string; path: string; st: 'changed' | 'new' | 'removed' }[] }): string;
export interface ChangeNode { id: string; path: string; part: string; kind: 'added' | 'changed' | 'removed' | 'affected'; added: number; removed: number; app?: boolean; unplanned?: boolean; what?: string; why?: string; lines: Line[] | null }
export interface ChangeData {
  topic: string; verdict?: Verdict | null; brief?: Brief; appParts?: number; appPartNames?: { part: string; name: string }[]; planned?: boolean; reader?: boolean;
  steps?: Record<string, Step>; path?: { title: string; id: string | null; changed: boolean; added: boolean; removed: boolean }[] | null; way?: { title: string; id: string | null; changed: boolean }[] | null; totals?: { files: number; added: number; removed: number }; skipped?: number; size?: import('./figures.mjs').Size | null;
  parts?: { part: string; name: string }[]; nodes?: ChangeNode[]; links?: { from: string; to: string; bad: { rule: string; why?: string } | null }[];
  findings?: { n: number; text: string; id: string | null; line: number | null }[];
  figures?: ((import('./figures.mjs').Pair | (import('./figures.mjs').Range & { kind: 'range'; name: string; inputWords: string })) & { title: string; by?: 'brief' | 'code' })[];
}
/** A value the change moved, drawn as a figure: bars, a new value, or the old one struck. */
export function figureHtml(f: import('./figures.mjs').Pair & { title: string; kind?: 'range'; inputWords?: string; min?: number; max?: number; k?: number; inUnit?: string; was?: unknown }): string;
export function changePageHtml(data: ChangeData): string;
export interface Named { title: string; id: string | null }
export interface Step {
  title: string; lean: { seen: Named[]; askedBy: Named[]; asks: Named[] };
  fns?: { key: string; title: string; st: string; from?: string }[]; unread?: boolean; movedOut?: { to: string; n: number }[]; moved?: { from: string; same: number; changed: string[] }[];
  written?: ReturnType<typeof stepWords>;
  /** one Step for several files: the page this file opens */
  sameAs?: string;
  order?: { key: string; title: string; st: string; steps: { d: number; t: string; st: string; was?: string }[]; more: number; changed: number; total: number; gone: string[]; quiet: boolean } | null;
}
export interface Brief { headline: string | null; from: 'brief' | 'plan' | null; wrote: boolean; stale?: boolean; cards: { title: string; before: string; now: string; files: string[]; full?: { before: string; now: string } }[]; named: { code: string; t: string }[] /* t '' when the line has no | */; whys: { file: string; t: string }[]; tries: { do: string; see: string }[]; open: string | null; long: string[]; sections: Sections; names: string[] }
/** The page's top: workflow/specs/<topic>.brief.txt as the builder wrote it, else the spec's End state as the headline (the rest is read from the code). */
export function briefOf(text: string | null | undefined, spec: string | null | undefined): Brief;
/** The first sentence of the comment a file opens with, from its diff lines; '' when it opens with code. */
export function openingWords(lines: Line[] | null | undefined): string;
/** The look the pages share (the change page's brief, the board page). */
export const BRIEF_CSS: string;
/** Text made safe for HTML. */
export function esc(s: unknown): string;
/** Data as JSON that is safe inside a script element. */
export function json(v: unknown): string;
/** A standalone page: its own style and script, nothing loaded from anywhere. */
export function shell(title: string, css: string, body: string, script?: string): string;
