export function importCycles(imports: Map<string, string[]>): string[][];
export function untestedFiles(graph: { imports: Map<string, string[]> }, isSource: (f: string) => boolean, isTest: (f: string) => boolean): string[];
export function untestedDiagnostic(file: string, testFiles?: string[]): string;
export function folderCycles(imports: Map<string, string[]>): { folders: string[]; through: string[] }[];
export function groupKey(line: string): string;
export function sideBySide(line: string): string;
