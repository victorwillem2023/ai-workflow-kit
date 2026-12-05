#!/usr/bin/env node
// "The app starts": the app is started the two ways it runs, the dev server (`npm run dev`) and the built app (the build, then
// `npm start`), and its first page opened in a headless Chrome or Edge (the ui module's workflow/scripts/browser.mjs). It fails
// when a file the page loads comes back with an error or not at all, when the console shows an error, or when the main screen
// does not show. Both, because the two serve the page differently: a page can work on one and break on the other.
// From pilot on the critical walks run on both as well (tests/smoke/<name>.json with "critical": true, the few paths a person
// cannot do without); in a prototype only the start is checked. First, without a browser: a server route that claims a whole
// folder of addresses (/map/*) where the page has a folder of its own files (src/web/map/) fails (lib/starts.mjs).
// A `checks` entry of the gate when the server, the screens or the build change, and always at gate:ship ("ship": true).
// Settings, all optional: "starts": { "path": "/", "see": "<words, or css:<selector>, the main screen shows>",
//   "dev": "<command>", "built": "<command>", "pages": ["src/web/", "public/"],
//   "exact": { "<server file>": { "/map/": "<why its handler hands every other address back>" } } }
//   (built: "performance.speed.serve", else npm start; {port} in one is its port).
//   node workflow/tools/starts.mjs [--url <address>] [--no-build]   (--url: only the app running there)
import './lib/nowindow.mjs'; // no console window per child process on Windows (lib/nowindow.mjs): first, before anything starts one
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildApp } from './lib/buildapp.mjs';
import { FILE, readLevels } from './lib/levels.mjs';
import { watchPage } from './lib/pagewatch.mjs';
import { startApp } from './lib/startapp.mjs';
import { criticalOn, mainScreenShown, overlapLines, prefixClaims } from './lib/starts.mjs';
import { hasWeb, surfacesOf, widthsOf } from './lib/surfaces.mjs';
import { readConfig } from './lib/config.mjs';

const CODE = /\.(?:[mc]?[jt]sx?|py|go|rs)$/;
const TEST = /(?:^|\/)(?:tests?|__tests__)\/|\.(?:test|spec)\.[^/]+$/;
// the folders whose files the page asks for by their address ("starts.pages" names others): not src/components and the like,
// which the build bundles
const PAGE_ROOTS = ['src/web/', 'public/'];
const SKIP = new Set(['node_modules', 'dist', 'build', '.git']);
const SHOW_MS = 10000; // how long the main screen gets to show once the page has loaded
const SETTLE_MS = 1000; // what the first screen starts (a late script, a data request) gets a moment to fail

/** The folders under `dir` as paths from the project, `dir` itself not included. */
function foldersUnder(dir, depth = 4) {
  if (depth < 0 || !existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && !SKIP.has(e.name))
    .flatMap((e) => { const p = `${dir.replace(/\/$/, '')}/${e.name}`; return [p, ...foldersUnder(p, depth - 1)]; });
}

/** The code files under `dir`, tests left out. */
function codeUnder(dir) {
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return [];
  return readdirSync(dir, { withFileTypes: true }).filter((e) => !SKIP.has(e.name))
    .flatMap((e) => { const p = `${dir.replace(/\/$/, '')}/${e.name}`; return e.isDirectory() ? codeUnder(p) : CODE.test(p) && !TEST.test(p) ? [p] : []; });
}

/** The lines that say where a server route claims a folder of the page's own files. */
export function routeOverlaps(config) {
  const roots = (config.starts?.pages ?? PAGE_ROOTS).filter((r) => existsSync(r));
  const folders = roots.flatMap((r) => foldersUnder(r));
  const claims = codeUnder(config.security?.server ?? 'src/server/').flatMap((file) => prefixClaims(readFileSync(file, 'utf8')).map((c) => ({ ...c, file })));
  return overlapLines(claims, folders, roots, config.starts?.exact);
}

/** The ways to start the app: [{ name, command, build }], and a note for each that cannot be started. */
function serversOf(config, noBuild) {
  const scripts = (() => { try { return JSON.parse(readFileSync('package.json', 'utf8')).scripts ?? {}; } catch { return {}; } })();
  const s = config.starts ?? {};
  // a dev script that is Vite alone takes its port as an argument, not from PORT
  const dev = s.dev ?? (!scripts.dev ? null : /^\s*vite\b/.test(scripts.dev) && !/--port\b/.test(scripts.dev) ? 'npm run dev -- --port {port} --strictPort' : 'npm run dev');
  const serve = config.performance?.speed?.serve;
  const built = s.built ?? serve?.command ?? (scripts.start ? 'npm start' : null);
  const env = !s.built && serve?.command ? serve.env ?? {} : {};
  const servers = [];
  const notes = [];
  if (dev) servers.push({ name: 'the dev server', label: 'dev', command: dev, build: false });
  else notes.push('the dev server: not checked, there is no "dev" script ("starts.dev" in workflow/config/gate.json names another command)');
  if (built) servers.push({ name: 'the built app', label: 'built', command: built, env, build: !noBuild && Boolean(scripts.build) });
  else notes.push('the built app: not checked, nothing starts it (a "start" script, or "starts.built" in workflow/config/gate.json)');
  return { servers, notes };
}

/** The critical walks (tests/smoke/<name>.json with "critical": true): [[name, walk]]. */
function criticalWalks(wm) {
  if (!existsSync(wm.DIR)) return [];
  return readdirSync(wm.DIR).filter((f) => f.endsWith('.json')).sort().flatMap((f) => {
    const text = readFileSync(join(wm.DIR, f), 'utf8');
    let critical = false;
    try { critical = JSON.parse(text).critical === true; } catch { /* readWalk says what is wrong */ }
    return critical ? [[f.slice(0, -5), wm.readWalk(text, f.slice(0, -5))]] : [];
  });
}

/** Opens the first page in a fresh browser: the problems seen, a picture of the page when there are any. */
async function openFirst(openBrowser, base, { path, see, width, label }) {
  const b = await openBrowser({ width });
  let watch;
  const found = [];
  try {
    watch = await watchPage(b);
    try { await b.go(new URL(path, base).href); } catch (e) { found.push(`the page did not load: ${e.message}`); }
    if (!found.length) {
      try { await b.until(mainScreenShown(see), SHOW_MS); } catch { found.push(`the main screen did not show within ${SHOW_MS / 1000} seconds${see ? ` ("${see}")` : ' (the page stayed empty)'}`); }
    }
    await new Promise((r) => setTimeout(r, SETTLE_MS));
    found.unshift(...watch.problems());
    if (found.length) { const shot = join(tmpdir(), `starts-${label}.png`); await b.shot(shot).catch(() => {}); found.push(`picture of the page: ${shot}`); }
    return found;
  } finally { watch?.stop(); await b.close(); }
}

/** One walk in a fresh browser, its page watched too: '' or why it failed. */
async function walkWatched(openBrowser, wm, base, w) {
  const b = await openBrowser({ width: w.width });
  let watch;
  try {
    watch = await watchPage(b);
    const why = await wm.walk(b, base, w).catch((e) => `stopped: ${e.message}`);
    return why || watch.problems()[0] || '';
  } finally { watch?.stop(); await b.close(); }
}

async function main(args) {
  const flag = (f) => args.includes(f);
  try { process.chdir(execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()); } catch { /* not in git: here */ }
  const config = readConfig();
  const levels = readLevels(existsSync(FILE) ? readFileSync(FILE, 'utf8') : null, (config.checks ?? []).map((c) => c.name));
  const failed = routeOverlaps(config);
  for (const l of failed) console.log(`starts: ${l}`);
  const names = surfacesOf(config).names;
  if (!hasWeb(names)) { if (!failed.length) console.log(`starts: no web pages (project.surfaces: ${names.join(', ')})`); return failed.length ? 1 : 0; }
  const browserAt = resolve('workflow/scripts/browser.mjs');
  if (!existsSync(browserAt)) { console.log('starts: the page is not opened: it needs the headless browser of the ui module (workflow/scripts/browser.mjs)'); return failed.length ? 1 : 0; }
  const { openBrowser } = await import(pathToFileURL(browserAt).href);
  const wm = await import(pathToFileURL(resolve('workflow/scripts/walk.mjs')).href);
  const s = config.starts ?? {};
  const page = { path: s.path ?? '/', see: s.see, width: widthsOf(names)[0] ?? 1280 };
  const walks = criticalOn(levels.phase) ? criticalWalks(wm) : [];
  const at = args.indexOf('--url');
  const { servers, notes } = at >= 0 ? { servers: [{ name: args[at + 1], label: 'app', url: args[at + 1] }], notes: [] } : serversOf(config, flag('--no-build'));
  const started = Date.now();
  let bad = failed.length;
  for (const server of servers) {
    const say = (why) => { bad++; console.log(`starts FAILED on ${server.name}${server.command ? ` (${server.command})` : ''}: ${why}`); };
    if (server.build) { const b = buildApp(); if (!b.ok && !b.none) { say(`the build failed\n${b.tail}`); continue; } }
    let app;
    try { app = server.url ? { base: server.url, stop: () => {} } : await startApp(server.command, { env: server.env ?? {}, named: server.name }); } catch (e) { say(`${e.message}: it must listen on the port PORT names (or takes it as {port}: vite --port {port}), or "starts.${server.label}" in workflow/config/gate.json names a command that does`); continue; }
    try {
      const found = await openFirst(openBrowser, app.base, { ...page, label: server.label });
      if (found.length) say(found.join('\n  '));
      for (const [name, w] of walks) { const why = await walkWatched(openBrowser, wm, app.base, w); if (why) say(`the critical walk ${name}: ${why}`); }
    } finally { app.stop(); }
  }
  for (const n of notes) console.log(`starts: ${n}`);
  if (!bad && servers.length) {
    const on = servers.map((x) => x.name).join(' and ');
    console.log(`starts: the app opens on ${on}${walks.length === 1 ? ', and its critical walk passes' : walks.length ? `, and its ${walks.length} critical walks pass` : ''} (${Math.round((Date.now() - started) / 1000)} s)`);
  }
  return bad ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then((code) => process.exit(code), (e) => { console.log(`starts: ${e.message}`); process.exit(1); });
}
