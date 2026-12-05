// Starts the app with a command from the project's config on a port of its own and waits until it answers, for the checks that
// open it in a browser (speed.mjs times the built app, starts.mjs opens the dev server and the built one). Stopped with its children.
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';

/** True when `url` answers at all (any status) within 3 seconds. */
export async function answers(url) {
  try { await fetch(url, { signal: AbortSignal.timeout(3000) }); return true; } catch { return false; }
}

/** A port nothing listens on now. */
export function freePort() {
  return new Promise((ok, fail) => { const s = createServer(); s.on('error', fail); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
}

/**
 * Runs `command` with PORT set (and `{port}` in it filled in, for a server that takes its port as an argument: vite --port {port})
 * and waits up to a minute for it to answer: { base, stop }. `named` says where the command comes
 * from in an error ("performance.speed.serve"). Throws when the port is taken, the app stops before it answers, or never answers.
 */
export async function startApp(command, { port, env = {}, named = command } = {}) {
  const p = port ?? (await freePort());
  // localhost, as the app may listen on it alone (::1 on some systems)
  const base = `http://localhost:${p}`;
  // something already on the port would be checked in the app's place
  if (await answers(base)) throw new Error(`port ${p} is in use already, so the app cannot start there (${named})`);
  // the project's own start command, from its config: a shell runs it as the owner wrote it
  // nosemgrep: javascript.lang.security.audit.spawn-shell-true.spawn-shell-true
  const line = command.replaceAll('{port}', String(p));
  const child = spawn(line, { shell: true, detached: process.platform !== 'win32', stdio: 'ignore', windowsHide: true, env: { ...process.env, PORT: String(p), ...env } });
  const stop = () => {
    try {
      if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
      else process.kill(-child.pid, 'SIGTERM');
    } catch { /* gone already */ }
  };
  let gone = false;
  child.on('exit', () => { gone = true; });
  for (let i = 0; i < 120 && !gone && !(await answers(base)); i++) await new Promise((r) => setTimeout(r, 500));
  if (gone) throw new Error(`the app stopped before it answered (${named}: ${line})`);
  if (!(await answers(base))) { stop(); throw new Error(`the app did not answer at ${base} within a minute (${named}: ${line})`); }
  return { base, stop };
}
