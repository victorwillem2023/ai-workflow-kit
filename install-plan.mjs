// install.mjs --dry-run: what the installer would do, without touching the project. The same installer runs on a copy of the
// project in a temporary folder. Include ignored settings and generated kit files.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, lstatSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative } from 'node:path';

const git = (cwd, ...a) => spawnSync('git', a, { cwd, encoding: 'utf8', maxBuffer: 64 << 20 });

// Include ignored kit destinations, without copying dependency trees or build caches.
export function projectFiles(target, kit) {
  const paths = new Set();
  const listed = git(target, 'ls-files', '-z', '--cached', '--others', '--exclude-standard');
  if (listed.error) throw listed.error;
  if (listed.status === 0) for (const f of listed.stdout.split('\0')) if (f) paths.add(f);
  // A starter kept by the installer can live anywhere, including an ignored src/ path.
  const include = (dir, prefix = '') => {
    if (!existsSync(dir)) return;
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const name = prefix + e.name;
      if (e.isDirectory()) include(join(dir, e.name), name + '/');
      else if (e.isFile()) paths.add(name);
    }
  };
  for (const tree of ['payload', 'starter', 'starter-python', 'starter-ts']) include(join(kit, tree));
  for (const m of readdirSync(join(kit, 'modules'))) {
    for (const tree of ['starter', 'payload']) include(join(kit, 'modules', m, tree));
  }
  const walk = (d, all) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (['.git', 'node_modules', '.venv', '__pycache__'].includes(e.name)) continue;
      const path = join(d, e.name);
      if (e.isDirectory() && (all || ['workflow', '.claude', '.github', '.opencode', '.agents', '.codex', 'docs'].includes(e.name))) walk(path, true);
      if (e.isFile() && (all || /^(?:CLAUDE\.md|AGENTS\.md|GEMINI\.md|opencode\.jsonc?|package\.json|tsconfig.*\.json|\.gitignore|\.gitattributes|\.tool-versions)$/.test(e.name))) paths.add(relative(target, path).replaceAll('\\', '/'));
    }
  };
  if (listed.status && listed.status !== 128) throw Error(listed.stderr);
  walk(target, listed.status !== 0);
  return [...paths].filter(f => lstatSync(join(target, f), { throwIfNoEntry: false })?.isFile());
}

/** Runs the installer on a copy and prints the plan. `args`: the command line without --dry-run. Returns the exit code. */
export function dryRun({ kit, target, args }) {
  const tmp = mkdtempSync(join(tmpdir(), 'kit-plan-'));
  // the same folder name, so a prefix or a name found from it is the same
  const copy = join(tmp, basename(target));
  try {
    for (const f of projectFiles(target, kit)) { mkdirSync(dirname(join(copy, f)), { recursive: true }); copyFileSync(join(target, f), join(copy, f)); }
    mkdirSync(copy, { recursive: true });
    const checked = (...args) => {
      const result = git(copy, ...args);
      if (result.status !== 0) throw Error(result.error?.message || result.stderr || 'Preview failed at git ' + args[0]);
      return result.stdout;
    };
    checked('init', '-q', '-b', 'main');
    const origin = git(target, 'remote', 'get-url', 'origin').stdout?.trim();
    if (origin) checked('remote', 'add', 'origin', origin);
    checked('add', '-f', '-A');
    checked('-c', 'user.name=plan', '-c', 'user.email=plan@example.invalid', 'commit', '-q', '--allow-empty', '-m', 'as it is');
    const run = spawnSync(process.execPath, [join(kit, 'install.mjs'), copy, ...args.slice(1)], { encoding: 'utf8', maxBuffer: 64 << 20 });
    if (run.error) throw run.error;
    const said = `${run.stdout}${run.stderr}`.replaceAll(copy, target).trim();
    checked('add', '-f', '-A');
    const fields = checked('diff', '--cached', '--name-status', '-z', '-M', 'HEAD').split('\0');
    const changes = [];
    for (let i = 0; fields[i];) {
      const code = fields[i++];
      changes.push([code, fields[i++], ...(code.startsWith('R') ? [fields[i++]] : [])]);
    }
    const group = (code) => changes.filter(([c]) => c.startsWith(code));
    // a long list (a first install adds hundreds) by folder, with how many in each; a short one file by file
    const names = (rows, show = (r) => r[1]) => {
      if (rows.length <= 25) return rows.map((r) => `    ${show(r)}`).join('\n');
      const by = new Map();
      for (const r of rows) {
        const parts = r[1].split('/');
        const depth = r[1].startsWith('.') || r[1].startsWith('docs/') ? 2 : 1; // .claude/skills/, workflow/guides/: one level deeper
        const key = parts.length > depth ? `${parts.slice(0, depth).join('/')}/` : r[1];
        by.set(key, (by.get(key) ?? 0) + 1);
      }
      return [...by].map(([d, n]) => `    ${d}${d.endsWith('/') ? `  (${n} file${n === 1 ? '' : 's'})` : ''}`).join('\n');
    };
    const size = (root, path) => lstatSync(join(root, path), { throwIfNoEntry: false })?.size ?? 0;
    const delta = changes.reduce((bytes, [code, path, to]) => bytes
      + (code === 'D' ? 0 : size(copy, to ?? path)) - (code === 'A' ? 0 : size(target, path)), 0);
    const out = [`Dry run: nothing was written to ${target}. The installer would say:`, said.split('\n').map((l) => `  | ${l}`).join('\n')];
    if (!changes.length) out.push('and change no file.');
    else out.push(`File size change: ${delta >= 0 ? '+' : ''}${delta} bytes across ${changes.length} changed paths (before dependency installation).`);
    for (const [code, what] of [['A', 'add'], ['M', 'change'], ['R', 'move'], ['D', 'remove']]) {
      const rows = group(code);
      if (rows.length) out.push(`It would ${what} ${rows.length} file${rows.length === 1 ? '' : 's'}:\n${names(rows, code === 'R' ? (r) => `${r[1]} -> ${r[2]}` : undefined)}`);
    }
    console.log(out.join('\n'));
    return run.status ?? 1;
  } finally {
    rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}
