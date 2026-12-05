import type { Graph } from './graph.mjs';
export interface Rule { name: string; why?: string; from: string; forbid?: string[]; forbidNode?: boolean; forbidUse?: string[]; except?: string[]; allow?: string[]; reach?: boolean }
export interface Violation { rule: string; file: string; target: string; key: string; chain?: string[] }
export function reachedFrom(graph: Graph, from: string, stop?: (file: string) => boolean): Map<string, string[]>;
export function findViolations(graph: Graph, rules: Rule[]): Violation[];
export function violationLine(v: Violation): string;
export function newViolations(all: Violation[], baselineKeys: string[]): Violation[];
