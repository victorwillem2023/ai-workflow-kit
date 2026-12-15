export type CardId = number | string;
interface Card { number: CardId; state: string; column: string | null; body?: string | null; repo?: string | null; alias?: string | null; waitsElsewhere?: string[]; closedElsewhere?: Record<string, string | null> }
export function cardTag(id: CardId): string;
export function cmpCardId(a: CardId, b: CardId): number;
export function dependsOnLines(body: string | null | undefined): string;
export function addDepends(body: string | null | undefined, numbers: (number | string)[]): string;
export function removeDepends(body: string | null | undefined, numbers: (number | string)[]): string;
export function renderTree(cards: (Card & { title?: string })[]): string;
export function dependsOn(body: string | null | undefined): number[];
export function mapRefs<T extends string | null | undefined>(body: T, fn: (ref: { repo: string | null; n: number }) => string | null): T;
export function mapDepends<T extends string | null | undefined>(body: T, fn: (ref: { repo: string | null; n: number }) => string | null): T;
export function ownRefsOnLines<T extends string | null | undefined>(body: T, repo: string | null | undefined): T;
export function ownRefs<T extends string | null | undefined>(body: T, repo: string | null | undefined): T;
export function dependsElsewhere(body: string | null | undefined): string[];
export function cardGraph(cards: Card[]): { waitsFor: Map<CardId, CardId[]>; unlocks: Map<CardId, number>; unlocked: Map<CardId, Set<CardId>>; unknown: Map<CardId, CardId[]>; elsewhere: Map<CardId, string[]>; loops: CardId[][] };
export function freshlyUnlocked<C extends Card & { closedAt?: string | null; updatedAt?: string | null }>(cards: C[], options?: { days?: number; now?: number; startable?: string[]; shippedAt?: Record<string, string> }): { card: C; by: CardId[] }[];
export function isDone(card: { state: string; column?: string | null } | null | undefined): boolean;
export function needsLine(deps: ({ number: CardId; title: string; state: string; column?: string | null } | { number: CardId; missing: true })[], elsewhere?: string[]): string | null;
