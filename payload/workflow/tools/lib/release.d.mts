export function nextVersion(v: string | null | undefined, kind: string | null | undefined): string | null;
export function withVersion(text: string, from: string, to: string): string;
export function appLines(appPkg: Record<string, unknown> | null | undefined, o: { name: string; repo?: string | null; to: string }): { dep: string; from: string; to: string | null }[];
