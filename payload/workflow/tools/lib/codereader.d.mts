export type Tree = unknown;
export type Parse = (path: string, text: string) => Tree;
/** Files it reads: JavaScript and TypeScript, not type files. */
export const readable: (f: string) => boolean;
/** Babel's parser from the project's packages, or null when the project has none. */
export function loadParser(root: string): Promise<Parse | null>;
/** A doc comment's first plain words as a title, or null. */
export const titleOf: (comment: string | null | undefined) => string | null;
/** A name in words: ownMaxLegKm -> own max leg km. */
export const split: (s: string) => string;
export interface Words { doc: Map<string, string>; consts: Map<string, string>; fields?: Map<string, string> }
/** Each function's comment cut short (names defined once only), each named setting's value, and each field's comment when it names a thing. */
export function projectWords(texts: [string, string][], types?: [string, string][]): Words;
export interface Said { d: number; t: string }
export interface Fn { key: string; name: string; title: string; body: string; steps: Said[] }
/** A file's functions, read aloud by fixed rules; null when the reader cannot read it. */
export function readFunctions(parse: Parse, path: string, text: string, words?: Partial<Words>): Fn[] | null;
export interface Compared { d: number; t: string; st: 'same' | 'changed' | 'new'; was?: string }
/** A function's steps now against before, and the lines it no longer has. */
export function compareSteps(was: Said[] | null, now: Said[]): { steps: Compared[]; gone: string[] };
