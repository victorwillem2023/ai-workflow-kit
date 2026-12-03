// A page the kit made (lib/changepage.mjs) opened where the owner is looking, by a script, never failing or slowing the command.
// In a session folder with "orchestrator": "orca": that session's own browser tab in Orca, beside the screen --serve opened there
// (the tab already showing the page is reloaded, so a hand-over run again adds no tab); elsewhere the default browser. It says
// where in one line; when nothing could open it, that line is the file's path.
// WORKFLOW_OPEN (tests): a node script that stands in for the browser (exit 0: opened); WORKFLOW_NO_OPEN: open nothing.
import './nowindow.mjs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { orcaRun } from './orca.mjs';

/** orca's answer as JSON, or null: a few seconds at most, since opening must never hold the command up. */
const ask = (args) => { const r = orcaRun([...args, '--json'], { timeout: 8000 }); if (r.error || r.status !== 0) return null; try { return JSON.parse(r.stdout || '{}'); } catch { return null; } };

/** The page in a session's tab: the one showing it already, reloaded and brought to the front, else a new one. */
function inSessionTab(url, session) {
  const at = ['--worktree', 'path:' + session];
  const list = ask(['tab', 'list', ...at]);
  if (!list) return false;
  const tab = (list.result?.tabs ?? []).find((t) => t.url === url);
  if (tab) return Boolean(ask(['reload', '--page', tab.browserPageId]) && ask(['tab', 'switch', '--page', tab.browserPageId, ...at, '--focus']));
  return Boolean(ask(['tab', 'create', '--url', url, ...at, '--focus']));
}

/** The page in the default browser: whether the system took it. */
function inBrowser(url) {
  const custom = process.env.WORKFLOW_OPEN;
  const [cmd, args] = custom ? [process.execPath, [custom, url]] : process.platform === 'win32' ? ['rundll32', ['url.dll,FileProtocolHandler', url]] : [process.platform === 'darwin' ? 'open' : 'xdg-open', [url]];
  const r = spawnSync(cmd, args, { stdio: 'ignore', windowsHide: true, timeout: 8000 });
  return !r.error && r.status === 0;
}

/** Opens the page `file`; `session`: the session folder whose Orca tab shows it (null: the default browser). The line to print. */
export function showPage(file, { session = null } = {}) {
  if (process.env.WORKFLOW_NO_OPEN) return 'page: ' + file;
  const url = pathToFileURL(resolve(file)).href;
  if (session && inSessionTab(url, session)) return 'page: ' + file + " (open in the session's browser tab)";
  if (inBrowser(url)) return 'page: ' + file + ' (open in the browser)';
  return 'page: ' + file + ' (could not open it: open the file in a browser)';
}
