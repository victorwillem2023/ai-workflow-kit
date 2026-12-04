export interface Row { refs?: number[]; bad?: boolean; mark?: 'new' | 'changed' | 'same'; t: string; before: string }
export interface Closer { title: string; pick: { when: string; then: string; sub: string }[]; match: { t: string; changed: boolean }[]; note: string; before: string; now: string }
export interface WrittenStep { kind: 'step'; file: string; title: string; about: string; rows: Row[]; outside: { key: string; t: string }[]; closer: Closer[] }
export interface Sections {
  rules: { kind: 'rule'; title: string; says: string; sides: { name: string; cases: { t: string; mark: 'new' | 'moved' | null }[] }[] }[];
  strips: { kind: 'strip'; title: string; says: string; boxes: { head: string; sub: string }[] }[];
  path: { t: string; file: string | null }[] | null;
  steps: WrittenStep[];
  /** Headline: and Card: lines after the sections, which are not read */
  late: number;
}
/** Where the brief's sections start (-1: none). */
export function sectionsAt(text: string | null | undefined): number;
/** The sections after the cards, as written. */
export function briefSections(text: string | null | undefined): Sections;
/** Their words as shown, for the code-name check. */
export function sectionWords(s: Sections): string;
/** The one changed file a written name means, or null. */
export function fileNamed(name: string | null | undefined, paths: string[]): string | null;
export interface Said { t: string; before: string; st: 'new' | 'changed' | 'same' | null; by: 'code' | 'agent' | 'none' }
/** A written step against the code: each row marked from the code steps it names. */
export function stepWords(w: WrittenStep, file: { order?: { key: string; st: string; steps: { d: number; t: string; st: string }[]; gone: string[] } | null; fns?: { key: string; title: string; st: string }[] } | null | undefined): {
  title: string; about: string; quiet: boolean; rows: Said[]; unsaid: { n: number; t: string; st: string }[]; gone: string[];
  outside: { t: string; st: string; by: 'code' | 'agent' }[]; closer: Closer[]; problems: string[];
};
