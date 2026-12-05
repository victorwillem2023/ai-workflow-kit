export type TokenParts = { cached: number; fresh: number; written: number; output: number };
export function typedText(line: unknown): string | null;
export function chatWork(chats: { lines: unknown[]; side?: boolean }[], o: { topic: string; folder: string; others?: string[]; prefix?: string | null; dir?: string | null; cards?: (number | string)[]; since?: Date | null; until?: Date | null }): { tokens: number | null; tokenParts: TokenParts | null; turns: number | null; chatTurns: number | null; tokensWhy: string | null; rounds: number | null; reviewed: boolean };
export function thirdRoundLine(rounds: number | null): string | null;
export const LONG_TURNS: number;
export function freshChatLine(topic: string, turns: number | null): string | null;
