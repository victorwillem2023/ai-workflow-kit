// One local restore point per Git worktree. Only files that changed are saved.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, isAbsolute, sep } from 'node:path';
import { projectFiles } from './install-plan.mjs';

function location(target) {
  const git = (...args) => execFileSync('git', args, { cwd: target, encoding: 'utf8' }).trim();
  if (realpathSync(git('rev-parse', '--show-toplevel')) !== realpathSync(target)) throw Error('Run backup or rollback at the Git project root');
  return join(git('rev-parse', '--absolute-git-dir'), 'workflow-rollback.json');
}
function entry(target, name) {
  const file = join(target, name);
  const rel = relative(target, file);
  if (!rel || isAbsolute(rel) || rel.split(sep).some(p => ['..', '.git'].includes(p.toLowerCase()))) throw Error('Invalid restore path ' + name);
  let current = target;
  for (const part of rel.split(sep)) {
    current = join(current, part);
    if (lstatSync(current, { throwIfNoEntry: false })?.isSymbolicLink()) throw Error('Cannot restore through link ' + name);
  }
  const stat = lstatSync(file, { throwIfNoEntry: false });
  if (!stat) return null;
  if (!stat.isFile()) throw Error('Expected file ' + name);
  const data = readFileSync(file);
  const mode = stat.mode & 0o777;
  return { data, mode, hash: mode + ':' + createHash('sha256').update(data).digest('hex') };
}
function kitPath(target) {
  const r = spawnSync('git', ['config', '--local', '--get', 'workflow.kit'], { cwd: target, encoding: 'utf8' });
  if (r.status === 1) return null;
  if (r.error || r.status !== 0) throw r.error ?? Error(r.stderr);
  return r.stdout.trim();
}
export function backup(target, kit, args) {
  const path = location(target);
  const oldKit = kitPath(target);
  const before = new Map(projectFiles(target, kit).map(f => [f, entry(target, f)]));
  const run = spawnSync(process.execPath, [join(kit, 'install.mjs'), ...args.filter(a => a !== '--backup')], { stdio: 'inherit' });
  const files = [];
  for (const name of new Set([...before.keys(), ...projectFiles(target, kit)])) {
    const old = before.get(name);
    const after = entry(target, name)?.hash ?? null;
    if ((old?.hash ?? null) !== after) files.push({ name, data: old?.data.toString('base64') ?? null, mode: old?.mode, after });
  }
  const newKit = kitPath(target);
  if (files.length || oldKit !== newKit) {
    const tmp = path + '.' + process.pid;
    writeFileSync(tmp, JSON.stringify({ target, oldKit, newKit, files }), { flag: 'wx', mode: 0o600 });
    renameSync(tmp, path);
    console.log('Saved ' + files.length + ' changes. Restore with node install.mjs "' + target + '" --rollback');
  }
  if (run.error) throw run.error;
  return run.status ?? 1;
}
export function restore(target, preview) {
  const path = location(target);
  if (!lstatSync(path, { throwIfNoEntry: false })?.isFile()) throw Error('No restore point. Use --backup when installing or updating.');
  const { target: root, files, oldKit, newKit } = JSON.parse(readFileSync(path, 'utf8'));
  if (target !== root) throw Error('Restore point belongs to ' + root);
  const conflicts = files.filter(f => (entry(target, f.name)?.hash ?? null) !== f.after).map(f => f.name);
  if (kitPath(target) !== newKit) conflicts.push('git config workflow.kit');
  if (conflicts.length) throw Error('Rollback stopped before writing. Changed since install: ' + conflicts.join(', '));
  if (preview) { console.log('Would restore ' + files.length + ' files:\n' + files.map(f => f.name).join('\n')); return 0; }
  for (const { name, data, mode } of files) {
    const file = join(target, name);
    if (data === null) unlinkSync(file);
    else {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, Buffer.from(data, 'base64'), { mode });
      chmodSync(file, mode);
    }
  }
  if (oldKit !== newKit) execFileSync('git', ['config', '--local', ...(oldKit === null ? ['--unset', 'workflow.kit'] : ['workflow.kit', oldKit])], { cwd: target });
  unlinkSync(path);
  console.log('Restored ' + files.length + ' files.');
  return 0;
}
