type Rec = { at?: string; topic?: string; cards?: number[]; subject?: string; files: string[]; areas?: string[]; type?: string };
export interface TroublePart { part: string; files: { file: string; ships: number; back: number }[]; of: number; ships: { at: string; tag: string; subject: string }[] }
export function troubleParts(input?: { records?: Rec[]; files?: string[]; areas?: string[]; last?: number; most?: number; recent?: number }): TroublePart[];
export function troubleMermaid(mermaid: string, ids: Record<string, string>, parts: string[], names?: Record<string, string>): string;
export function troublePageHtml(input: { card?: { number: number; title: string; url?: string | null } | null; why?: string[]; mermaid?: string; parts?: TroublePart[]; names?: Record<string, string>; titles?: Record<string, string>; all?: string[] }): string;
