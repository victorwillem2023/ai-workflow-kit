interface Card { number: number; state: string; column: string | null; body?: string | null; waitsElsewhere?: string[]; closedElsewhere?: Record<string, string | null> }
export function dependsOnLines(body: string | null | undefined): string;
export function addDepends(body: string | null | undefined, numbers: (number | string)[]): string;
export function removeDepends(body: string | null | undefined, numbers: (number | string)[]): string;
export function renderTree(cards: Card[] & { title?: string }[]): string;
export function dependsOn(body: string | null | undefined): number[];
export function mapRefs<T extends string | null | undefined>(body: T, fn: (ref: { repo: string | null; n: number }) => string | null): T;
export function mapDepends<T extends string | null | undefined>(body: T, fn: (ref: { repo: string | null; n: number }) => string | null): T;
export function ownRefsOnLines<T extends string | null | undefined>(body: T, repo: string | null | undefined): T;
export function ownRefs<T extends string | null | undefined>(body: T, repo: string | null | undefined): T;
export function dependsElsewhere(body: string | null | undefined): string[];
export function cardGraph(cards: Card[]): { waitsFor: Map<number, number[]>; unlocks: Map<number, number>; unlocked: Map<number, Set<number>>; unknown: Map<number, number[]>; elsewhere: Map<number, string[]>; loops: number[][] };
export function freshlyUnlocked<C extends Card & { closedAt?: string | null; updatedAt?: string | null }>(cards: C[], options?: { days?: number; now?: number; startable?: string[]; shippedAt?: Record<number, string> }): { card: C; by: (number | string)[] }[];
export function isDone(card: { state: string; column?: string | null } | null | undefined): boolean;
export function needsLine(deps: ({ number: number; title: string; state: string; column?: string | null } | { number: number; missing: true })[], elsewhere?: string[]): string | null;
