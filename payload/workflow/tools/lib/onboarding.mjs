export const agents = {
  claude: 'Claude Code',
  codex: 'Codex',
  opencode: 'OpenCode',
  antigravity: 'Antigravity (Gemini)',
};

export function onboarding(agent) {
  const name = Object.hasOwn(agents, agent) ? agents[agent] : 'your coding agent';
  const prefix = agent === 'codex' ? '$' : '/';
  const command = skill => agent === 'antigravity' ? 'the ' + skill + ' skill' : prefix + skill;
  const activation = {
    codex: 'Review AGENTS.md and trust the project hooks in /hooks before relying on them. ',
    opencode: 'Review opencode.jsonc or opencode.json and the project plugin. ',
    antigravity: 'Review GEMINI.md and the skills and hooks in .agents. ',
  }[agent] ?? '';
  return { name, activation, command };
}
