export const LATER: Record<string, string>;
export const STOP: string;
export function waits(skill: string, phase: string): boolean;
export function withStop(text: string): string;
export function withoutStop(text: string): string;
export function dueIn(root: string, phase: string): string[];
