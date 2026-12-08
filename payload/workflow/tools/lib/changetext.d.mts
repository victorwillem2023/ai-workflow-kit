import type { Sections, stepWords } from './briefsteps.mjs';
export type Line = [' ' | '+' | '-', string];
export function parsePatch(text: string, paths: string[]): Record<string, Line[] | null>;
export interface Finding { n: number; text: string; path: string | null; line: number | null }
export function findingsOf(text: string | null | undefined, paths: string[]): Finding[];
/** A finding for the owner: its first sentence without file, line or tag, and its label ('No test' for a (tests) tag, else 'Fault'). */
export function findingWords(text: string | null | undefined): { text: string; pill: 'Fault' | 'No test' };
/** What needs the owner's look, one line each. */
export function looksOf(d: ChangeData & { nodes: ChangeNode[]; links: NonNullable<ChangeData['links']>; findings: NonNullable<ChangeData['findings']>; parts: NonNullable<ChangeData['parts']> }): { pill: string; text: string; id: string | null }[];
export interface Verdict { word: 'Fits' | 'Watch'; text: string }
export interface ChangeNode { id: string; path: string; part: string; kind: 'added' | 'changed' | 'removed' | 'affected'; added: number; removed: number; app?: boolean; unplanned?: boolean; what?: string; why?: string; lines: Line[] | null }
export interface ChangeData {
  topic: string; verdict?: Verdict | null; brief?: Brief; names?: Record<string, string>; appParts?: number; appPartNames?: { part: string; name: string }[]; planned?: boolean; reader?: boolean;
  steps?: Record<string, Step>; path?: { title: string; id: string | null; changed: boolean; added: boolean; removed: boolean }[] | null; way?: { title: string; id: string | null; changed: boolean }[] | null; totals?: { files: number; added: number; removed: number }; skipped?: number; size?: import('./figures.mjs').Size | null;
  parts?: { part: string; name: string }[]; nodes?: ChangeNode[]; links?: { from: string; to: string; bad: { rule: string; why?: string } | null }[];
  findings?: { n: number; text: string; id: string | null; line: number | null }[];
  figures?: ((import('./figures.mjs').Pair | (import('./figures.mjs').Range & { kind: 'range'; name: string; inputWords: string })) & { title: string; by?: 'brief' | 'code' })[];
}
export interface Named { title: string; id: string | null }
export interface Step {
  title: string; lean: { seen: Named[]; askedBy: Named[]; asks: Named[] };
  fns?: { key: string; title: string; st: string; from?: string }[]; unread?: boolean; movedOut?: { to: string; n: number }[]; moved?: { from: string; same: number; changed: string[] }[];
  written?: ReturnType<typeof stepWords>;
  /** one Step for several files: the file whose Step says this one too */
  sameAs?: string;
  order?: { key: string; title: string; st: string; steps: { d: number; t: string; st: string; was?: string }[]; more: number; changed: number; total: number; gone: string[]; quiet: boolean } | null;
}
export interface Brief { headline: string | null; from: 'brief' | 'card' | 'plan' | null; wrote: boolean; stale?: boolean; cards: { title: string; before: string; now: string; files: string[] }[]; named: { code: string; t: string }[] /* t '' when the line has no | */; whys: { file: string; t: string }[]; long: string[]; sections: Sections; names: string[] }
/** The top of the change's text: workflow/specs/<topic>.brief.txt as the builder wrote it, else the spec's End state as the headline (the rest is read from the code). */
export function briefOf(text: string | null | undefined, spec: string | null | undefined): Brief;
/** The first sentence of the comment a file opens with, from its diff lines; '' when it opens with code. */
export function openingWords(lines: Line[] | null | undefined): string;
export type Figure = (import('./figures.mjs').Pair | import('./figures.mjs').Size | Record<string, unknown>) & { title: string; why?: string };
/** A value the change moved, as a figure in text, its title first: bars, a line, a list, or the old value and the new. */
export function figureText(f: Figure): string[];
/** The opening paragraph: where the change sits, whether anything needs a look, where the words come from. */
export function ledeOf(input: { touched?: string[]; still?: number; looks?: number; wrote?: boolean; from?: Brief['from']; stale?: boolean }): string;
/** The change as text: lines for a code block. */
export function changeText(data: ChangeData): string[];
/** Each changed file of the app in words (--words): lines for a code block. */
export function stepsText(data: ChangeData): string[];
export interface PlanData { topic: string; headline?: string | null; verdict?: Verdict | null; line?: { title: string; sub: string; st: 'changed' | 'same' }[]; parts?: { name: string; files: { title: string; st: 'changed' | 'new' | 'removed' }[] }[]; untouched?: string[]; looks?: { pill: string; text: string }[] }
/** The plan before it is built, in the same form: lines for a code block. */
export function planText(input: PlanData): string[];
