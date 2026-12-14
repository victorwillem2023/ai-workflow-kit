export interface BoardCard { number: number; title: string; size: string | null; type: string | null; goal: boolean; why: string | null; full: string | null; url: string | null }
export interface BoardColumns { columns: { title: string; n?: number; sub: string; groups: { title?: string; command?: string; cards: number[] }[] }[]; cards: Record<number, BoardCard>; links: { from: number; to: number }[] }
type Card = { number: number; title: string; state: string; labels: string[]; column: string | null; body?: string };
export function boardColumns(input?: { ranked?: Card[]; all?: Card[]; plan?: { limit: number; count: number; free: number; sessions: number[][]; after: { card: number; by: number | string; place?: string; running?: boolean; needs?: boolean }[] } | null; startable?: string[]; unsorted?: string; goal?: number[]; types?: string[]; repo?: string; later?: number }): BoardColumns | null;
/** The board as a figure in text: lines for a code block. */
export function boardText(input: BoardColumns & { goal?: string | null; offers?: string[] }): string[];
export function boardBrief(data: BoardColumns | null, all: Card[]): string[];
