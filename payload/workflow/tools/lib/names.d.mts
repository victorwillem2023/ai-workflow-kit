export const NAMES_FILE: string;
export const MAX_NAME_WORDS: number;
export const FOLDER_NAME: string;
export const CODE_GROUP: string;
/** The nested names file as flat [key, value] pairs: a file or folder by its path, a code name as itself. */
export function flatNames(o: Record<string, unknown>, prefix?: string): [string, unknown][];
export function nameProblem(t: string | null | undefined): string;
export function readNames(text: string | null | undefined): { names: Map<string, string>; problems: string[] };
export function asName(t: string | null | undefined): string;

/** What the app has no name for yet: its parts, then the folders inside them, then its files, each with a hint (its opening comment's first sentence). */
export function unnamed(o: { files: string[]; names: Map<string, string>; partOf: (file: string) => string; hint?: (file: string) => string }): { key: string; kind: 'part' | 'folder' | 'file'; hint: string }[];
/** The names file's text in order, nested like the folders, then the code names under "Settings and functions". */
export function sortedNamesText(obj: Record<string, string>, isPath: (key: string) => boolean): string;
/** The exported settings and functions imported by at least `min` other files, the most used first. */
export function usedCodeNames(texts: Map<string, string>, min?: number): { name: string; file: string; uses: number }[];
/** The names file of the project at root, read (no file: none). */
export function projectNames(root?: string): Map<string, string>;
/** A path's own name and the name of the nearest named folder it sits in. */
export function sayPath(names: Map<string, string>, key: string): { name: string; in: string };
/** A text with each named path said by its name first: "The b step (src/a/b.ts)". */
export function labelPaths(text: string, names: Map<string, string>): string;
/** Says each named path in this command's output by its name first (not with --json). */
export function namePathsInOutput(root?: string): void;
