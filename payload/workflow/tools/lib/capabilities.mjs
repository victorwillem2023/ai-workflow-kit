// Commands that the installer, diagnostics and skills recommend. Keep the direct command
// available when a project already uses that npm name for something else.
const entries = [
  ['doctor', 'doctor', 'Diagnose local setup', true],
  ['status', 'status', 'Resume work in this folder', true],
  ['gate', 'gate', 'Check the current change', true],
  ['gate:all', 'gate', 'Run the full checks', true, '--all'],
  ['gate:ship', 'gate', 'Check readiness to ship', false, '--ship'],
  ['verify', 'verify', 'Plan verification for a change', true],
  ['map', 'map', 'Refresh the project map', true],
  ['models', 'models', 'Show model recommendations'],
  ['build:loop', 'build-loop', 'Run the approved build loop with configured models'],
  ['harness', 'harness', 'Regenerate agent files'],
  ['kit:usage', 'usage', 'Review observed multi-agent skill, guide and module use'],
  ['cost', 'sessioncost', 'Summarize local session costs'],
];

export const capabilities = entries.map(([name, tool, description, minimal = false, flags = '']) => {
  const file = 'workflow/tools/' + tool + '.mjs';
  return { name, description, minimal, file, command: ('node ' + file + ' ' + flags).trim() };
});

export function commandsFor(minimal) {
  return capabilities.filter(c => !minimal || c.minimal);
}
