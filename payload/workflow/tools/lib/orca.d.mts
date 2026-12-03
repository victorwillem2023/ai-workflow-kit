import type { SpawnSyncReturns } from 'node:child_process';
export const quoted: (a: string) => string;
export function orcaRun(args: string[], opts?: { timeout?: number }): SpawnSyncReturns<string>;
