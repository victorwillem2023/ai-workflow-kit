export type Value = number | string | boolean;
/** A setting's value as written: a number (a sum of numbers too), a text or yes/no; undefined for anything else. */
export function valueOf(raw: string): Value | undefined;
/** The file's top-level settings (const NAME = value): name -> value, as written, and the first words of the comment above. */
export function settingsOf(text: string | null | undefined): Map<string, { value: Value; raw: string; doc: string }>;
/** A setting's unit from its name (WARM_WAIT_MS: ms), or ''. */
export function unitOf(name: string): string;
/** A value as the owner reads it (600 ms: 0.6 s, 10000 m: 10 km, 1/3: one third). */
export function sayValue(v: Value | null | undefined, unit?: string): string;
export type Shape = { kind: 'wait'; again: boolean } | { kind: 'batch'; of: string };
export interface Pair { id: string; name: string; was: Value | undefined; now: Value; unit: string; doc: string; shape?: Shape }
/** The shape a value takes where the code uses it ('wait': a time handed to setTimeout; 'batch': a count a list is cut by), or null. */
export function shapeOf(name: string, unit: string, texts: string[], value?: Value): Shape | null;
export interface Range { id: string; fn: string; doc: string; min: number; max: number; input: string; k: number; unit: string; inUnit: string; names: string[]; was?: { min: number; max: number; k: number } }
/** The ranges a change made or moved (Math.min(MAX, Math.max(MIN, x * SHARE))); lookup reads a setting from another file. */
export function rangesOf<F extends { id: string; was: string | null; now: string | null }>(files: F[], lookup?: (name: string, file: F, side: 'was' | 'now') => Value | undefined): Range[];
/** A code name in words. */
export function split(s: string): string;
export interface Stops { id: string; key: string; title: string; stops: { t: string; fresh: boolean }[] }
/** Where a new or changed function now does nothing: the stops it opens with, when one is new. */
export function stopsOf(files: { id: string; was: import('./codereader.mjs').Fn[] | null; now: import('./codereader.mjs').Fn[] | null }[]): Stops[];
export interface Picks { id: string; key: string; title: string; options: { v: string; when: string; fresh: boolean }[] }
/** Where a new or changed function picks one of two or three outcomes, from the code reader. */
export function picksOf(files: { id: string; was: import('./codereader.mjs').Fn[] | null; now: import('./codereader.mjs').Fn[] | null }[]): Picks[];
export interface Takes { id: string; key: string; title: string; otherwise: 'yes' | 'no'; sides: { yes?: { t: string; st: 'same' | 'new' | 'moved' | 'gone'; by?: 'brief' }[]; no?: { t: string; st: 'same' | 'new' | 'moved' | 'gone'; by?: 'brief' }[] }; cases?: string[] }
/** Who a yes-or-no function now takes: the cases a change added to or took out of its answers. */
export function takesOf(files: { id: string; was: import('./codereader.mjs').Fn[] | null; now: import('./codereader.mjs').Fn[] | null }[]): Takes[];
export interface Size { kind: 'size'; id: ''; name: 'files'; title: string; by: 'code'; groups: { k: 'app' | 'tests' | 'data' | 'docs' | 'made' | 'other'; label: string; files: number; lines: number; binary: number }[] }
/** How big a change really is: its files by kind; null for a small change with no binary file. */
export function sizeOf(rows: { path: string; added: number; removed: number; binary: boolean }[], is: { isApp: (f: string) => boolean; isTest: (f: string) => boolean; isCode: (f: string) => boolean; isMade: (f: string) => boolean }): Size | null;
/** Every figure of a change as its text draws it (lib/changetext.mjs), and the notes for the builder about the brief. */
export function figuresOf(input: { texts: { id: string; path: string; was: string | null; now: string | null }[]; brief: { named: { code: string; t: string; kept?: boolean }[]; cards: { title: string; before: string; now: string }[] }; lookup?: (name: string, file: { id: string; path: string; was: string | null; now: string | null }, side: 'was' | 'now') => Value | undefined; fnsOf?: ((path: string, text: string | null) => import('./codereader.mjs').Fn[] | null) | null }): { figures: (Record<string, unknown> & { id: string; name: string; title: string; by: 'brief' | 'code'; why?: string })[]; notes: string[] };
/** The values a change moved or added, file by file (was undefined: new). */
export function valuePairs(files: { id: string; path: string; was: string | null; now: string | null }[]): Pair[];
/** A figure's title: the builder's Name: words, else the comment over it, else its name in words. */
export function figureTitle(p: Pair, named?: Map<string, string>): string;
/** The numbers a text states that no moved value holds. */
export function numbersNotRead(text: string | null | undefined, pairs: Pair[]): string[];
export const CODE_VALUE: RegExp;
/** A figure's title as one fixed sentence for its kind, from the project's names; "Name needed" where one lacks. */
export function figureSentence(f: Record<string, unknown>, nameOf: (code: string) => string | null | undefined, fileName?: string | null): string;
