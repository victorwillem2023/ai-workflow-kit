import type { CardId } from './cardgraph.d.mts';
type Card = { number: CardId; title: string; labels: string[]; column?: string | null; state: string; body?: string; repo?: string | null; alias?: string | null };
export type Today = { limit: number; count: number; free: number; sessions: CardId[][]; after: { card: CardId; by: CardId | string; place?: string; running?: boolean; needs?: boolean }[]; unknown: CardId[] };
export function today(ranked: Card[], options?: { all?: Card[]; places?: Map<CardId, string[]>; areas?: string[]; limit?: number; sessions?: { topic: string; cards: CardId[]; finished?: boolean }[] | null; perSession?: number; claims?: Map<CardId, string[]>; written?: Map<CardId, string[]>; held?: { topic: string; cards?: CardId[]; files: string[] }[]; smallAreas?: Record<string, number> }): Today;
export function todayLines(t: Today, options?: { show?: number }): string[];
export function touchedParts(body: string | null | undefined): string[];
export function besideLine(t: Today, number: CardId): string;
export function afterWords(a: Today['after'][number]): string;
