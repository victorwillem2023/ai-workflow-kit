// Orca's command line (https://orca.dev), as its own guide for agents gives it: the one way the kit runs it, for the sessions
// (workflow/scripts/session-adopt.mjs) and for a page opened in a session's browser tab (lib/showpage.mjs).
// WORKFLOW_ORCA (tests): a node script that stands in for the orca command.
import { spawnSync } from 'node:child_process';

/** An argument as a shell reads it whole (Windows runs orca's .cmd file through one). */
export const quoted = (a) => (/^[\w@%+=:,./\\-]+$/.test(a) ? a : `"${String(a).replace(/"/g, '\\"')}"`);

/** Runs orca with `args`: spawnSync's result. On Windows the command may be a .cmd file, which needs a shell (the arguments are quoted). */
export function orcaRun(args, { timeout = 30000 } = {}) {
  const custom = process.env.WORKFLOW_ORCA;
  const opts = { encoding: 'utf8', windowsHide: true, maxBuffer: 16 << 20, timeout };
  if (custom) return spawnSync(process.execPath, [custom, ...args], opts);
  const res = spawnSync('orca', args, opts);
  if (res.error?.code !== 'ENOENT' || process.platform !== 'win32') return res;
  // nosemgrep: javascript.lang.security.audit.spawn-shell-true.spawn-shell-true
  return spawnSync(['orca', ...args.map(quoted)].join(' '), { ...opts, shell: true });
}
