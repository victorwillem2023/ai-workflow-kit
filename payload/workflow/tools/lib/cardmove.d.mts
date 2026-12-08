import type { Board, GhRunner } from './board.mjs';
export function relink<T extends string | null | undefined>(body: T, o: { before: string; after: string; from: string; to: string; moved: Map<number, number>; whole?: boolean }): T;
export function targetBoard(board: Board, run: GhRunner, to: string, project?: number | string | null): Board;
export function moveCards(board: Board, run: GhRunner, o: { to: string; numbers: number[]; project?: number | string | null; go?: boolean }): { board: number; cards: { number: number; title: string; column: string | null; was?: string | null; to?: number }[]; skipped: { number: number; why: string }[]; relinked: string[] };
