export interface LauncherConfig {
  command: string;
  args?: string[];
  cwd?: 'target' | 'main';
}
export interface LauncherVars {
  dir?: string;
  mainDir?: string;
  prompt?: string;
  agent?: string;
  model?: string;
  effort?: string;
  topic?: string;
  repo?: string;
}
export interface LaunchResult {
  started: boolean;
  via: string;
  error?: string;
  args?: string[];
}
export function expandTemplate(text: string, vars?: LauncherVars): string;
export function hasLauncher(sessionCfg: { orchestrator?: string; launcher?: LauncherConfig | null } | null | undefined): boolean;
export function runCustomLauncher(launcher: LauncherConfig | null | undefined, vars?: LauncherVars, spawnFn?: (...args: unknown[]) => { error?: NodeJS.ErrnoException; status?: number | null; stdout?: string; stderr?: string }): LaunchResult;
