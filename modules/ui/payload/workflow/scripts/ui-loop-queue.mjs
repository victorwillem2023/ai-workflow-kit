// Prompt queue and git write-tree checkpoint engine for the live UI loop (ui module).
// Stores the queue in the worktree's git dir (untracked, never committed), enforces ui.paths guardrails,
// refuses to edit on main by default, and snapshots/restores UI files via git write-tree without touching git log.
// Usage:
//   node workflow/scripts/ui-loop-queue.mjs --list [--json]
//   node workflow/scripts/ui-loop-queue.mjs --add "<prompt>"
//   node workflow/scripts/ui-loop-queue.mjs --next [--json] [--allow-main]
//   node workflow/scripts/ui-loop-queue.mjs --done <id> [--summary "<note>"]
//   node workflow/scripts/ui-loop-queue.mjs --needs-card <id> "<why>"
//   node workflow/scripts/ui-loop-queue.mjs --revert [id] [--allow-main]
import '../tools/lib/nowindow.mjs'; // no console window per child process on Windows (lib/nowindow.mjs): first, before anything starts one
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readConfig } from '../tools/lib/config.mjs';
import { matchesAny } from '../tools/lib/glob.mjs';

export const DEFAULT_UI_PATHS = ['src/web/**', 'index.html'];
export const DEFAULT_CSS_WATCH = ['src/web/css/**'];
const QUEUE_FILE = 'ui-loop-queue.json';

const toPosix = (p) => String(p).replace(/\\/g, '/').replace(/^\.\//, '');

function git(args, cwd, opts = {}) {
  const { env, input, trim = true } = opts;
  const out = execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    input,
    env: env ? { ...process.env, ...env } : process.env,
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
    maxBuffer: 32 * 1024 * 1024,
  });
  return trim ? out.trim() : out;
}

/** Reads UI loop settings from workflow/config/code.json (falling back to defaults). */
export function readUiLoopConfig(cwd = process.cwd()) {
  let cfg = {};
  try { cfg = readConfig(cwd) ?? {}; } catch { cfg = {}; }
  const ui = cfg.ui && typeof cfg.ui === 'object' ? cfg.ui : {};
  const paths = Array.isArray(ui.paths) && ui.paths.length ? ui.paths.map(toPosix) : [...DEFAULT_UI_PATHS];
  const cssWatch = Array.isArray(ui.cssWatch) && ui.cssWatch.length ? ui.cssWatch.map(toPosix) : [...DEFAULT_CSS_WATCH];
  const mainBranch = typeof cfg.git?.main === 'string' && cfg.git.main ? cfg.git.main : 'main';
  return { paths, cssWatch, mainBranch };
}

/** True when a repo-relative path is allowed by ui.paths. */
export function isUiPath(filePath, uiPaths = DEFAULT_UI_PATHS) {
  return matchesAny(toPosix(filePath), uiPaths);
}

/** Splits repo-relative paths into those inside ui.paths and those outside. */
export function partitionUiPaths(files, uiPaths = DEFAULT_UI_PATHS) {
  const inside = [];
  const outside = [];
  for (const raw of files) {
    const f = toPosix(raw);
    if (!f) continue;
    if (isUiPath(f, uiPaths)) inside.push(f);
    else outside.push(f);
  }
  return { inside, outside };
}

/** Resolves the worktree's git directory (untracked, per-worktree). */
export function resolveGitDir(cwd = process.cwd()) {
  const raw = git(['rev-parse', '--git-dir'], cwd);
  return resolve(cwd, raw);
}

/** Returns the current branch name, or '' when detached. */
export function currentBranch(cwd = process.cwd()) {
  try { return git(['branch', '--show-current'], cwd); } catch { return ''; }
}

/** Refuses edits on main unless allowMain is explicitly set. */
export function assertNotMain(cwd = process.cwd(), opts = {}) {
  if (opts.allowMain) return;
  const mainBranch = opts.mainBranch ?? readUiLoopConfig(cwd).mainBranch;
  const branch = currentBranch(cwd);
  if (branch === mainBranch || branch === 'master') {
    throw new Error(`Refusing UI loop edit on "${branch}". Switch to a session worktree/branch (or pass --allow-main).`);
  }
}

/** Path to the untracked queue file inside the worktree's git dir. */
export function queueFilePath(cwd = process.cwd()) {
  return join(resolveGitDir(cwd), QUEUE_FILE);
}

/** Reads the queue state from the worktree's git dir. */
export function readQueue(cwd = process.cwd()) {
  const file = queueFilePath(cwd);
  if (!existsSync(file)) return { version: 1, nextId: 1, items: [] };
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8'));
    const items = Array.isArray(parsed.items) ? parsed.items : [];
    const nextId = typeof parsed.nextId === 'number' && parsed.nextId >= 1 ? parsed.nextId : items.length + 1;
    return { version: 1, nextId, items };
  } catch {
    return { version: 1, nextId: 1, items: [] };
  }
}

/** Persists the queue state atomically into the worktree's git dir. */
export function writeQueue(cwd, state) {
  const file = queueFilePath(cwd);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
  return state;
}

function makeTempIndexPath(cwd) {
  return join(resolveGitDir(cwd), `ui-loop-index-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.tmp`);
}

function withWorkingTreeIndex(cwd, fn) {
  const tmpIndex = makeTempIndexPath(cwd);
  const env = { GIT_INDEX_FILE: tmpIndex };
  try {
    // Seed from HEAD if it exists, then stage only dirty/untracked paths (much faster than full-repo `git add -A`).
    let hasHead = true;
    try { git(['read-tree', 'HEAD'], cwd, { env }); } catch { hasHead = false; }
    if (!hasHead) {
      git(['add', '-A'], cwd, { env });
    } else {
      const statusRaw = git(['status', '--porcelain=v1', '-z', '-uall'], cwd, { trim: false });
      const dirty = [];
      const entries = statusRaw ? statusRaw.split('\0') : [];
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        if (!entry || entry.length < 4) continue;
        const xy = entry.slice(0, 2);
        const pathA = entry.slice(3);
        if (pathA) dirty.push(pathA);
        if (xy.includes('R') || xy.includes('C')) {
          const pathB = entries[++i];
          if (pathB) dirty.push(pathB);
        }
      }
      const unique = [...new Set(dirty)];
      for (let i = 0; i < unique.length; i += 200) {
        git(['add', '-A', '--', ...unique.slice(i, i + 200)], cwd, { env });
      }
    }
    return fn(env);
  } finally {
    try { rmSync(tmpIndex, { force: true }); } catch { /* already gone */ }
  }
}

/** Captures a git write-tree snapshot of the current working tree without touching the real index or git log. */
export function createCheckpoint(cwd = process.cwd()) {
  return withWorkingTreeIndex(cwd, (env) => git(['write-tree'], cwd, { env }));
}

/** Lists all repo-relative files changed (added, modified, deleted, untracked) since a checkpoint tree. */
export function changedFilesSince(cwd, treeHash) {
  if (!treeHash) return [];
  return withWorkingTreeIndex(cwd, (env) => {
    const raw = git(['diff', '--cached', '--no-renames', '--name-only', '-z', treeHash], cwd, { env, trim: false });
    return raw ? raw.split('\0').filter(Boolean).map(toPosix) : [];
  });
}

/** Restores only changed files matching uiPaths (or all changed files when uiPaths is null) to treeHash. */
export function restoreCheckpoint(cwd, treeHash, uiPaths = readUiLoopConfig(cwd).paths) {
  if (!treeHash) throw new Error('Checkpoint tree hash is required to revert.');
  const match = (f) => (uiPaths === null ? true : isUiPath(f, uiPaths));
  const changed = changedFilesSince(cwd, treeHash).filter(match);
  if (!changed.length) return { restoredFiles: [], removedFiles: [] };

  const treeRaw = git(['ls-tree', '-r', '--name-only', '-z', treeHash], cwd, { trim: false });
  const treeSet = new Set(treeRaw ? treeRaw.split('\0').filter(Boolean).map(toPosix).filter(match) : []);

  const toRestore = [];
  const removedFiles = [];
  for (const f of changed) {
    if (treeSet.has(f)) toRestore.push(f);
    else {
      rmSync(join(cwd, f), { force: true });
      removedFiles.push(f);
    }
  }

  if (toRestore.length) {
    const tmpIndex = makeTempIndexPath(cwd);
    const env = { GIT_INDEX_FILE: tmpIndex };
    try {
      git(['read-tree', treeHash], cwd, { env });
      git(['checkout-index', '-f', '-z', '--stdin'], cwd, { env, input: `${toRestore.join('\0')}\0`, trim: false });
    } finally {
      try { rmSync(tmpIndex, { force: true }); } catch { /* already gone */ }
    }
  }

  return { restoredFiles: toRestore, removedFiles };
}

/** Adds a new prompt to the queue. */
export function enqueuePrompt(cwd, input) {
  const prompt = String(input?.prompt ?? '').trim();
  if (!prompt) throw new Error('Prompt text cannot be empty.');
  const state = readQueue(cwd);
  const now = new Date().toISOString();
  const item = {
    id: state.nextId++,
    prompt,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
    context: input?.context ?? null,
    checkpoint: null,
    files: [],
    reason: null,
    summary: null,
  };
  state.items.push(item);
  writeQueue(cwd, state);
  return item;
}

/** Claims the next pending prompt, taking a pre-edit git write-tree checkpoint. */
export function claimNext(cwd, opts = {}) {
  assertNotMain(cwd, opts);
  const state = readQueue(cwd);
  const active = state.items.find((x) => x.status === 'working');
  if (active) {
    throw new Error(`Prompt #${active.id} is already working. Finish it with --done ${active.id} or --needs-card ${active.id} "<why>" first.`);
  }
  const next = state.items.find((x) => x.status === 'pending');
  if (!next) return null;
  const tree = createCheckpoint(cwd);
  next.status = 'working';
  next.checkpoint = { tree, branch: currentBranch(cwd) };
  next.updatedAt = new Date().toISOString();
  writeQueue(cwd, state);
  return next;
}

/** Validates that all edits since the prompt's checkpoint stayed within ui.paths and marks it done. */
export function markDone(cwd, id, opts = {}) {
  const numId = Number(id);
  const state = readQueue(cwd);
  const item = state.items.find((x) => x.id === numId);
  if (!item) throw new Error(`Prompt #${id} not found.`);
  if (item.status !== 'working' || !item.checkpoint?.tree) {
    throw new Error(`Prompt #${item.id} is not claimed/working (run --next first so a checkpoint exists).`);
  }
  const uiPaths = opts.uiPaths ?? readUiLoopConfig(cwd).paths;
  const changed = changedFilesSince(cwd, item.checkpoint.tree);
  const { inside, outside } = partitionUiPaths(changed, uiPaths);
  if (outside.length) {
    throw new Error(
      `Prompt #${item.id} modified files outside ui.paths (${outside.join(', ')}). ` +
      `Revert non-UI edits and mark it with --needs-card ${item.id} "<why>" instead.`,
    );
  }
  item.status = 'done';
  item.files = inside;
  if (opts.summary) item.summary = String(opts.summary).trim();
  item.updatedAt = new Date().toISOString();
  writeQueue(cwd, state);
  return item;
}

/** Marks a prompt as needing a full core/pipeline card instead of a UI-only tweak. */
export function markNeedsCard(cwd, id, reason, opts = {}) {
  const numId = Number(id);
  const why = String(reason ?? '').trim();
  if (!why) throw new Error('Give a short reason why this prompt needs a card.');
  const state = readQueue(cwd);
  const item = state.items.find((x) => x.id === numId);
  if (!item) throw new Error(`Prompt #${id} not found.`);
  if (opts.revert && item.checkpoint?.tree) {
    assertNotMain(cwd, opts);
    const scope = opts.revertAll ? null : (opts.uiPaths ?? readUiLoopConfig(cwd).paths);
    restoreCheckpoint(cwd, item.checkpoint.tree, scope);
  }
  item.status = 'needs-card';
  item.reason = why;
  item.updatedAt = new Date().toISOString();
  writeQueue(cwd, state);
  return item;
}

/** Reverts UI files to the pre-edit checkpoint of prompt #id (or the latest applied/working prompt). */
export function revertTo(cwd, id, opts = {}) {
  assertNotMain(cwd, opts);
  const state = readQueue(cwd);
  let target;
  if (id !== undefined && id !== null && id !== '') {
    const numId = Number(id);
    target = state.items.find((x) => x.id === numId);
    if (!target) throw new Error(`Prompt #${id} not found.`);
  } else {
    for (let i = state.items.length - 1; i >= 0; i--) {
      const it = state.items[i];
      if (it.checkpoint?.tree && (it.status === 'done' || it.status === 'working')) {
        target = it;
        break;
      }
    }
    if (!target) throw new Error('Nothing to revert: no applied or working prompt has a checkpoint.');
  }
  if (!target.checkpoint?.tree) {
    throw new Error(`Prompt #${target.id} has no checkpoint to revert to.`);
  }
  const branch = currentBranch(cwd);
  if (target.checkpoint.branch && branch && target.checkpoint.branch !== branch) {
    throw new Error(`Prompt #${target.id} checkpoint belongs to branch "${target.checkpoint.branch}", not current branch "${branch}".`);
  }
  const uiPaths = opts.uiPaths ?? readUiLoopConfig(cwd).paths;
  const { restoredFiles, removedFiles } = restoreCheckpoint(cwd, target.checkpoint.tree, uiPaths);
  const now = new Date().toISOString();
  const revertedIds = [];
  for (const it of state.items) {
    if (it.id >= target.id && (it.status === 'done' || it.status === 'working')) {
      it.status = 'reverted';
      it.updatedAt = now;
      revertedIds.push(it.id);
    }
  }
  writeQueue(cwd, state);
  return { targetId: target.id, revertedIds, tree: target.checkpoint.tree, restoredFiles, removedFiles };
}

/** Returns queue items plus current branch and UI config summary. */
export function listQueue(cwd = process.cwd()) {
  const cfg = readUiLoopConfig(cwd);
  const state = readQueue(cwd);
  const branch = currentBranch(cwd);
  const onMain = branch === cfg.mainBranch || branch === 'master';
  return { branch, onMain, uiPaths: cfg.paths, cssWatch: cfg.cssWatch, items: state.items };
}

function formatItem(it) {
  const tag = `[${it.status}]`.padEnd(12);
  const extra = it.reason ? ` — ${it.reason}` : it.files?.length ? ` (${it.files.length} file${it.files.length === 1 ? '' : 's'})` : '';
  return `#${it.id} ${tag} ${it.prompt}${extra}`;
}

function runCli(argv, cwd = process.cwd()) {
  const json = argv.includes('--json');
  const allowMain = argv.includes('--allow-main');
  const flag = (name) => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const print = (obj, text) => console.log(json ? JSON.stringify(obj, null, 2) : text);

  if (argv.includes('--list') || argv.length === 0) {
    const data = listQueue(cwd);
    const lines = data.items.length ? data.items.map(formatItem).join('\n') : 'UI loop queue is empty.';
    print(data, lines);
    return;
  }
  if (argv.includes('--add')) {
    const prompt = flag('--add');
    const item = enqueuePrompt(cwd, { prompt });
    print(item, `Queued #${item.id}: ${item.prompt}`);
    return;
  }
  if (argv.includes('--next')) {
    const item = claimNext(cwd, { allowMain });
    if (!item) { print(null, 'No pending prompts in UI loop queue.'); return; }
    print(item, `Claimed #${item.id} (checkpoint ${item.checkpoint.tree.slice(0, 8)}): ${item.prompt}`);
    return;
  }
  if (argv.includes('--done')) {
    const id = flag('--done');
    const summary = flag('--summary');
    const item = markDone(cwd, id, { summary });
    print(item, `Done #${item.id} (${item.files.length} UI file${item.files.length === 1 ? '' : 's'}).`);
    return;
  }
  if (argv.includes('--needs-card')) {
    const i = argv.indexOf('--needs-card');
    const id = argv[i + 1];
    const reason = argv[i + 2];
    const item = markNeedsCard(cwd, id, reason, { allowMain, revert: argv.includes('--revert') });
    print(item, `Marked #${item.id} needs-card: ${item.reason}`);
    return;
  }
  if (argv.includes('--revert')) {
    const i = argv.indexOf('--revert');
    const next = argv[i + 1];
    const id = next && !next.startsWith('--') ? next : undefined;
    const res = revertTo(cwd, id, { allowMain });
    print(res, `Reverted to before #${res.targetId} (${res.restoredFiles.length} restored, ${res.removedFiles.length} removed).`);
    return;
  }
  throw new Error('Usage: ui-loop-queue.mjs --list | --add "<prompt>" | --next | --done <id> | --needs-card <id> "<why>" | --revert [id]');
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  try { runCli(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(1); }
}
