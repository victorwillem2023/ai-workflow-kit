/** The most characters a figure is wide. */
export const WIDTH: number;
/** Words on lines of at most n characters; past most lines the last one ends in "…". */
export function wrap(text: string | null | undefined, n: number, most?: number): string[];
/** A row of boxes with an arrow from each to the next; a stop with a mark gets a heavy frame and its mark under its title. */
export function chain(stops: { title: string; mark?: string }[], opts?: { width?: number; box?: number }): string[];
/** Bars, one a row; a soft one (the value before) lighter. */
export function bars(rows: { label: string; value: number; say?: string; note?: string; soft?: boolean }[], opts?: { width?: number }): string[];
/** A line that starts flat, rises and ends flat: a value with a floor and a cap against what it grows with. */
export function rise(line: { low: string; high: string; from: string; to: string; x1: number; x2: number; under?: string }, opts?: { width?: number; height?: number }): string[];
/** Groups with their items under them, the marks in one column. */
export function tree(groups: { title: string; note?: string; items: { text: string; mark?: string }[] }[]): string[];
/** Lines in a frame with its title in the top edge; heavy: the one to act on. */
export function frame(title: string, lines: string[], opts?: { width?: number; heavy?: boolean }): string[];
/** Columns of text side by side, each as wide as its longest cell (most: a cap per column). */
export function table(rows: string[][], opts?: { gap?: number; most?: number[] }): string[];
