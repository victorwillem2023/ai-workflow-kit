import type { Hotspot } from './hotspots.mjs';
import type { ShipRecord } from './shipped.mjs';
type Card = { number: number; title: string; state: string; labels: string[]; body?: string | null };
export function filesNamed(text: string | null | undefined): string[];
export function shapeEvidence(parts: string[], records: ShipRecord[]): string[];
export function codeAdvice(card: Card, o?: { quiet?: Set<string>; spots?: Hotspot[]; records?: ShipRecord[]; areas?: string[]; open?: Card[]; health?: string; back?: { file: string; ships: number; back: number; repairs: string[]; of: number }[] }): { file: string; kind: string; card: number | null; line: string } | null;
export const FEEL: string[];
export function feelLine(card: { title: string; body?: string; labels: string[] }, o?: { words?: string[]; phone?: boolean; spike?: boolean }): string | null;
