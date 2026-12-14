export type SkillTier = 'plan' | 'build' | 'fast';
export interface AgentMeta { id: string; name: string; prefix: string }
export const AGENTS: Record<string, AgentMeta>;
export function detectAgent(env?: NodeJS.ProcessEnv): string | null;
export function formatCommand(agent: string | null | undefined, skill: string, args?: string): string;
export function skillTier(fm?: { tier?: string; model?: string }): SkillTier;
export function isRulesShim(text: string): boolean;
export function rulesFileOf(root?: string): 'AGENTS.md' | 'CLAUDE.md';
export function readAgentSessions(root: string, sinceMs: number, env?: NodeJS.ProcessEnv): {
  chats: number;
  byAgent: Record<string, number>;
  skills: Set<string>;
  scripts: Set<string>;
  paths: Set<string>;
};
