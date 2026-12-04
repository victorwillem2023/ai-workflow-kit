export type Value = number | string | boolean;
/** A setting's value as written: a number (a sum of numbers too), a text or yes/no; undefined for anything else. */
export function valueOf(raw: string): Value | undefined;
/** The file's top-level settings (const NAME = value): name -> value, as written, and the first words of the comment above. */
export function settingsOf(text: string | null | undefined): Map<string, { value: Value; raw: string; doc: string }>;
/** A setting's unit from its name (WARM_WAIT_MS: ms), or ''. */
export function unitOf(name: string): string;
/** A value as the owner reads it (600 ms: 0.6 s, 10000 m: 10 km, 1/3: one third). */
export function sayValue(v: Value | null | undefined, unit?: string): string;
export interface Shape { kind: 'wait'; again: boolean }
export interface Pair { id: string; name: string; was: Value | undefined; now: Value; unit: string; doc: string; shape?: Shape }
/** The shape a value takes where the code uses it ('wait': a time handed to setTimeout), or null. */
export function shapeOf(name: string, unit: string, texts: string[]): Shape | null;
/** The values a change moved or added, file by file (was undefined: new). */
export function valuePairs(files: { id: string; path: string; was: string | null; now: string | null }[]): Pair[];
/** A figure's title: the builder's Name: words, else the comment over it, else its name in words. */
export function figureTitle(p: Pair, named?: Map<string, string>): string;
/** The numbers a text states that no moved value holds. */
export function numbersNotRead(text: string | null | undefined, pairs: Pair[]): string[];
