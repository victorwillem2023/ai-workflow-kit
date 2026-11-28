export function typedText(line: unknown): string | null;
export function chatWork(chats: { lines: unknown[]; side?: boolean }[], o: { topic: string; folder: string; others?: string[]; prefix?: string | null; dir?: string | null; cards?: (number | string)[]; since?: Date | null; until?: Date | null }): { tokens: number | null; tokensWhy: string | null; rounds: number | null; reviewed: boolean };
export function thirdRoundLine(rounds: number | null): string | null;
