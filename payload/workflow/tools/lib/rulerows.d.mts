export interface LongRuleRow { line: number; key: string; length: number; files: number }
export function longRuleRows(text: string | null | undefined, max?: number): LongRuleRow[];
export function newLongRuleRows(rows: LongRuleRow[], known?: Record<string, number>): LongRuleRow[];
export function longRowLine(file: string, row: LongRuleRow, max?: number): string;
export function longRuleCells(file: string, text: string | null | undefined, max?: number): string[];
export function ruleTestProblems(file: string, text: string | null | undefined, exists: (path: string) => boolean, column?: string): string[];
