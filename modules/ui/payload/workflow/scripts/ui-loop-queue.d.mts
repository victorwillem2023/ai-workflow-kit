export const DEFAULT_UI_PATHS: string[];
export const DEFAULT_CSS_WATCH: string[];

export interface UiLoopConfig {
  paths: string[];
  cssWatch: string[];
  mainBranch: string;
}

export interface UiLoopPromptContext {
  selector?: string;
  tag?: string;
  classes?: string[];
  text?: string;
  html?: string;
  bbox?: { x: number; y: number; width: number; height: number };
  styles?: Record<string, string>;
  viewport?: { width: number; height: number };
  url?: string;
  consoleErrors?: string[];
  appContext?: unknown;
}

export interface UiLoopItem {
  id: number;
  prompt: string;
  status: 'pending' | 'working' | 'done' | 'needs-card' | 'reverted';
  createdAt: string;
  updatedAt: string;
  context: UiLoopPromptContext | null;
  checkpoint: { tree: string; branch?: string } | null;
  files: string[];
  reason: string | null;
  summary: string | null;
}

export interface UiLoopQueueState {
  version: number;
  nextId: number;
  items: UiLoopItem[];
}

export interface UiLoopList {
  branch: string;
  onMain: boolean;
  uiPaths: string[];
  cssWatch: string[];
  items: UiLoopItem[];
}

export interface RevertResult {
  targetId: number;
  revertedIds: number[];
  tree: string;
  restoredFiles: string[];
  removedFiles: string[];
}

export function readUiLoopConfig(cwd?: string): UiLoopConfig;
export function isUiPath(filePath: string, uiPaths?: string[]): boolean;
export function partitionUiPaths(files: string[], uiPaths?: string[]): { inside: string[]; outside: string[] };
export function resolveGitDir(cwd?: string): string;
export function currentBranch(cwd?: string): string;
export function assertNotMain(cwd?: string, opts?: { allowMain?: boolean; mainBranch?: string }): void;
export function queueFilePath(cwd?: string): string;
export function readQueue(cwd?: string): UiLoopQueueState;
export function writeQueue(cwd: string, state: UiLoopQueueState): UiLoopQueueState;
export function createCheckpoint(cwd?: string): string;
export function changedFilesSince(cwd: string, treeHash: string): string[];
export function restoreCheckpoint(cwd: string, treeHash: string, uiPaths?: string[] | null): { restoredFiles: string[]; removedFiles: string[] };
export function enqueuePrompt(cwd: string, input: { prompt: string; context?: UiLoopPromptContext | null }): UiLoopItem;
export function claimNext(cwd: string, opts?: { allowMain?: boolean; mainBranch?: string }): UiLoopItem | null;
export function markDone(cwd: string, id: number | string, opts?: { uiPaths?: string[]; summary?: string }): UiLoopItem;
export function markNeedsCard(cwd: string, id: number | string, reason: string, opts?: { allowMain?: boolean; revert?: boolean; revertAll?: boolean; uiPaths?: string[] }): UiLoopItem;
export function revertTo(cwd: string, id?: number | string, opts?: { allowMain?: boolean; mainBranch?: string; uiPaths?: string[] }): RevertResult;
export function listQueue(cwd?: string): UiLoopList;
