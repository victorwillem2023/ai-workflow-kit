// Tool-agnostic session launcher: runs a configured `session.launcher` command template ({ command, args }) in any repo folder
// (parent or linked child) without hardcoding a specific orchestrator. Placeholders ({dir}, {prompt}, {agent}, {model}, {effort},
// {topic}, {repo}) are expanded in a single pass per argument. On Windows, `.cmd` wrappers fall back to a quoted shell call.
import { spawnSync } from 'node:child_process';
import { quoted } from './orca.mjs';

const PLACEHOLDER = /\{(dir|prompt|agent|model|effort|topic|repo)\}/g;

/** Replaces `{key}` placeholders in `text` in a single pass using `vars` (missing values become ''). */
export function expandTemplate(text, vars = {}) {
  return String(text ?? '').replace(PLACEHOLDER, (_, k) => String(vars[k] ?? ''));
}

/** True when a custom launcher or an orchestrator is configured under `session` in workflow/config/sessions.json. */
export function hasLauncher(sessionCfg) {
  if (sessionCfg?.launcher?.command) return true;
  const orch = String(sessionCfg?.orchestrator ?? '').trim().toLowerCase();
  return Boolean(orch && orch !== 'none');
}

/**
 * Runs a custom `session.launcher` ({ command, args?, cwd? }) with expanded placeholder arguments.
 * Runs directly without a shell; on Windows falls back to a quoted shell invocation when spawnSync hits ENOENT/EINVAL (e.g. `.cmd`).
 */
export function runCustomLauncher(launcher, vars = {}, spawnFn = spawnSync) {
  const command = String(launcher?.command ?? '').trim();
  if (!command) return { started: false, via: '', error: 'launcher.command is empty' };
  const rawArgs = Array.isArray(launcher.args) ? launcher.args : [];
  const args = rawArgs.map((a) => expandTemplate(a, vars));
  const cwd = launcher.cwd === 'main' && vars.mainDir ? vars.mainDir : (vars.dir || process.cwd());
  const opts = { cwd, encoding: 'utf8', windowsHide: true, timeout: 30000 };
  let res = spawnFn(command, args, opts);
  if ((res.error?.code === 'ENOENT' || res.error?.code === 'EINVAL') && process.platform === 'win32') {
    // nosemgrep: javascript.lang.security.audit.spawn-shell-true.spawn-shell-true
    res = spawnFn([quoted(command), ...args.map(quoted)].join(' '), { ...opts, shell: true });
  }
  if (res.error || res.status !== 0) {
    const msg = res.error?.code === 'ENOENT'
      ? `launcher "${command}" is not found`
      : (res.stderr || res.stdout || res.error?.message || `exit ${res.status}`).trim().split('\n')[0];
    return { started: false, via: command, error: msg, args };
  }
  return { started: true, via: command, args };
}
