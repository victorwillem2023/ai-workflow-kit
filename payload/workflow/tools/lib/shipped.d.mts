export interface ShipRecord { at: string; topic: string; cards: number[]; subject: string; started: string | null; days: number | null; files: string[]; added?: string[]; lines: number; effort: string | null; sizedFrom?: string; areas: string[]; type: string | null; tokens: number | null; tokenParts?: { cached: number; fresh: number; written: number; output: number }; turns?: number | null; tokensWhy?: string; measure?: string; kit?: string | null; gate?: { seconds: number; tests: number; files: number; whole: boolean }; rounds: number | null; roundsNoted?: boolean; review: Record<string, number> | null; others?: string[]; hard: { file: string; why: string }[] }
export interface Measured { n: number; by: Record<string, { n: number; lines: number; files: number; rounds: number | null; days: number | null; tokens: number | null; tokensIn: 'new' | 'all' | null }>; cost: { small: number; medium: number; large: number; measured: string[] } | null; areas: Record<string, number>; outliers: ShipRecord[] }
export const FILE: string;
export const FINDINGS: string[];
/** the files a script writes (lock files, the file map): no change of the person's own */
export const GENERATED: RegExp;
export function parseNumstat(text: string): { file: string; lines: number }[];
export function shipRecord(input: { topic: string; cards?: (number | string)[]; subject?: string; at?: Date | string; started?: Date | string | null; numstat?: string; added?: string | null; labels?: string[]; areas?: string[]; types?: string[]; tokens?: number | null; tokenParts?: { cached: number; fresh: number; written: number; output: number } | null; turns?: number | null; tokensWhy?: string | null; rounds?: number | null; kit?: string | null; sizedFrom?: string | null; gate?: { seconds: number; tests: number; files: number; whole: boolean } | null }): ShipRecord;
export function parseRecords(text: string | null | undefined): ShipRecord[];
export function recordsText(records: ShipRecord[]): string;
export function addRecord(records: ShipRecord[], record: ShipRecord): ShipRecord[];
export function parseReview(text: string | null | undefined): Record<string, number> | null;
export function otherWords(text: string | null | undefined): string[];
export function parseHard(text: string | null | undefined): { file: string; why: string } | null;
export function withNote(records: ShipRecord[], topic: string, note?: { rounds?: number | null; review?: Record<string, number> | null; others?: string[]; hard?: ({ file: string; why: string } | null)[] }): { records: ShipRecord[]; found: boolean };
export function calibrate(records: ShipRecord[], o?: { min?: number }): Measured;
export function sizeForArea(effort: string | null | undefined, labels: string[], areas?: Record<string, number> | null): { effort: string; from: string; area: string; factor: number } | null;
export function sizedEffort(label: string, labels: string[], areas: Record<string, number> | null | undefined, names?: string[]): { label: string; sized: { effort: string; from: string; area: string; factor: number } | null; say: string };
export function sizedFrom(body: string | null | undefined): string | null;
export function withSized(body: string | null | undefined, sized: { effort: string; from: string; area: string; factor: number } | null): string;
export function smallAreas(records: ShipRecord[], o?: { min?: number; last?: number }): Record<string, number>;
export function hardFiles(records: ShipRecord[], o?: { min?: number }): { file: string; cards: string[]; whys: string[] }[];
export function areaFiles(records: ShipRecord[], area: string, o?: { last?: number }): { file: string; of: number; total: number }[];
export function reviewPatterns(records: ShipRecord[], o?: { last?: number }): { kind: string; say: string; cards: number; of: number }[];
export function kitLine(records: ShipRecord[], o?: { min?: number }): string | null;
export function tookLines(all: ShipRecord[], o?: { since?: Date | null; min?: number }): string[];
export interface ComingBack { files: { file: string; ships: number; back: number; repairs: string[]; of: number; lastAt: string | null }[]; scatter: { area: string; wide: number; of: number; ships: string[]; lastAt: string | null }[]; cameBack: { n: number; of: number; parts: { part: string; n: number }[] }; rounds: { part: string; rounds: number; ship: string; at: string }[] }
export function comingBack(records: any[], o?: { last?: number; often?: number; twice?: number; days?: number; window?: number; wide?: number; recent?: number; rounds?: number }): ComingBack;
export function trendLines(records: unknown[], o?: { now?: Date; cards?: { createdAt?: string | null; closedAt?: string | null }[] | null; days?: number }): string[];
export function workTokens(r: ShipRecord): number | null;
