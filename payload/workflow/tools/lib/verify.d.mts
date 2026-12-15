export interface ScopeInfo {
  source: 'diff' | 'proposed' | 'card' | 'unknown';
  provisional: boolean;
  files: string[];
}

export interface RequiredCheck {
  id: string;
  label: string;
  command: string;
  reason: string;
}

export interface ReusableProtection {
  mode: 'suite' | 'files' | 'none';
  whole: boolean;
  tests: string[];
  walks: string[];
  note: string;
  coverageNote: string;
}

export interface OptionalMethod {
  method: string;
  tool: string;
  reason: string;
  fallback?: string;
}

export interface UnavailableTool {
  tool: string;
  declared: boolean;
  available: boolean;
  reason: string;
  fallback?: string;
}

export interface VerificationPlan {
  scope: ScopeInfo;
  phase: 'prototype' | 'pilot' | 'production';
  lang: 'ts' | 'python' | 'rust' | 'go';
  required: RequiredCheck[];
  reusable: ReusableProtection;
  optional: OptionalMethod[];
  unavailable: UnavailableTool[];
  questions: string[];
  settled: boolean;
  note: string;
}

export interface ToolAvailability {
  generator?: { tool: string; declared: boolean; available: boolean; reason?: string };
  browser?: { declared: boolean; available: boolean; reason?: string };
  measure?: { available: boolean };
  smokeWalks?: { name: string; file: string; critical: boolean }[];
}

export function extractPathsFromPlan(text: string | null | undefined): string[];
export function normalizePath(p: string): string;
export function classifyFiles(
  files: string[],
  opts: { isCode: (f: string) => boolean; isTest: (f: string) => boolean; config?: Record<string, unknown> },
): {
  code: string[];
  tests: string[];
  docs: string[];
  ui: string[];
  boundary: string[];
  data: string[];
  core: string[];
  configOnly: string[];
  other: string[];
};
export function planVerification(input: {
  scope: ScopeInfo;
  phase?: 'prototype' | 'pilot' | 'production';
  lang?: 'ts' | 'python' | 'rust' | 'go';
  ship?: boolean;
  scripts?: Record<string, string> | null;
  config?: Record<string, unknown>;
  modules?: string[];
  isCode: (f: string) => boolean;
  isTest: (f: string) => boolean;
  testSelection: { mode: 'suite' | 'files' | 'none'; files: string[]; whole: boolean; kit?: boolean; note: string };
  graphUnknown?: boolean;
  sensitiveMatched?: string[];
  dueProjectChecks?: { name: string; command: string }[];
  tools?: ToolAvailability;
}): VerificationPlan;
export function formatPlanText(plan: VerificationPlan): string;
