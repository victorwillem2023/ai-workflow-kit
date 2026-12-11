type Entry = { name?: string; hosts?: string[]; files?: string[]; licence?: string; terms?: string; commercial?: string; credit?: string; checked?: string; data?: boolean; why?: string };
type Inputs = { hosts: Map<string, string[]>; data: string[]; notices: Map<string, string>; shown: string };
export const DATA_FILE: RegExp;
export const NOT_COMMERCIAL: RegExp;
export const ANSWERS: string[];
export function licenceInputs(o: { paths: string[]; read: (path: string) => string | null; isCode: (f: string) => boolean; isTest: (f: string) => boolean }): Inputs;
export function projectInputs(o: { config: { roots?: string[]; skipFiles?: string[] }; paths: string[]; read: (path: string) => string | null; isCode: (f: string) => boolean; isTest: (f: string) => boolean }): Inputs;
export function licenceVerdict(o: { licences: Entry[] | null | undefined; hosts: Map<string, string[]>; data: string[]; notices: Map<string, string>; shown?: string; matches: (path: string, globs?: string[]) => boolean; phase?: string }): { fail: string[]; advise: string[]; note: string };
export function draftEntries(o: { licences: Entry[] | null | undefined; hosts: Map<string, string[]>; data: string[]; matches: (path: string, globs?: string[]) => boolean }): Entry[];
