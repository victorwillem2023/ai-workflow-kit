import type { Server } from 'node:http';
import type { UiLoopItem } from './ui-loop-queue.mjs';

export const OVERLAY_TAG: string;
export const WORKER_AGENTS: string[];
export const DEFAULT_WORKER_MODELS: Record<string, string>;

export interface UiLoopCliOptions {
  target: string;
  targetExplicit: boolean;
  port: number;
  portExplicit: boolean;
  host: string;
  allowMain: boolean;
  worker: boolean;
  dev: boolean;
  worktree: boolean;
  agent?: string;
  model?: string;
}

export interface WorkerRunResult {
  code?: number;
  stdout?: string;
  stderr?: string;
}

export interface StartUiLoopOptions {
  cwd?: string;
  target?: string;
  port?: number;
  host?: string;
  allowMain?: boolean;
  cssWatch?: string[];
  worker?: boolean;
  agent?: string;
  model?: string;
  workerRunner?: (item: UiLoopItem, prompt: string) => Promise<WorkerRunResult> | WorkerRunResult;
}

export interface RunningUiLoop {
  server: Server;
  url: string;
  port: number;
  target: string;
  workerAgent: string | null;
  broadcast(event: string, payload: unknown): void;
  close(): Promise<void>;
}

export function parseUiLoopArgs(argv: string[]): UiLoopCliOptions;
export function injectOverlay(html: string): string;
export function watchRootsForGlobs(cwd: string, globs?: string[]): string[];
export function buildWorkerPrompt(item: UiLoopItem, opts: { uiPaths: string[]; targetUrl: string }): string;
export function workerCliArgs(cmd: string, model?: string, opts?: { sessionId?: string; prompt?: string }): string[];
export function startUiLoop(options?: StartUiLoopOptions): Promise<RunningUiLoop>;
