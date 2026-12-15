import type { CardId } from './cardgraph.d.mts';
export interface BoardCard { number: CardId; title: string; size: string | null; type: string | null; goal: boolean; why: string | null; full: string | null; url: string | null }
export interface BoardColumns { columns: { title: string; n?: number; sub: string; groups: { title?: string; command?: string; cards: CardId[] }[] }[]; cards: Record<string, BoardCard>; links: { from: CardId; to: CardId }[] }
type Card = { number: CardId; title: string; state: string; labels: string[]; column: string | null; body?: string; repo?: string | null; alias?: string | null; rawNumber?: number };
export function boardColumns(input?: { ranked?: Card[]; all?: Card[]; plan?: { limit: number; count: number; free: number; sessions: CardId[][]; after: { card: CardId; by: CardId | string; place?: string; running?: boolean; needs?: boolean }[] } | null; startable?: string[]; unsorted?: string; goal?: CardId[]; types?: string[]; repo?: string; later?: number }): BoardColumns | null;
/** The board as a figure in text: lines for a code block. */
export function boardText(input: BoardColumns & { goal?: string | null; offers?: string[] }): string[];
export function boardBrief(data: BoardColumns | null, all: Card[]): string[];
