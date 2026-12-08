import type { Fn } from './codereader.mjs';
export const isRust: (f: string) => boolean;
/** A Rust file's functions (steps not read: noSteps). */
export function rustFunctions(text: string | null | undefined): (Fn & { noSteps: true })[];
