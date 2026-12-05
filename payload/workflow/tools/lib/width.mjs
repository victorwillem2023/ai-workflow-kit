// Folders that hold too many files directly: `width` in workflow/config/rules.json ({ max: 25, include: [globs] }). Past a few dozen
// files side by side nobody can see what a folder is for; a group of them that does one job goes in a sub-folder with a front
// door. Wide folders of today are kept in the baseline and may not get wider. Pure: file paths in, counts out.
import { matchesAny } from './glob.mjs';

/** The files directly in each folder: { folder: n }, only the folders over `max`. */
export function wideFolders(paths, { max = 25, include = ['**'] } = {}) {
  const per = {};
  for (const p of paths) {
    if (!matchesAny(p, include)) continue;
    const at = p.lastIndexOf('/');
    const dir = at < 0 ? '.' : p.slice(0, at);
    per[dir] = (per[dir] ?? 0) + 1;
  }
  return Object.fromEntries(Object.entries(per).filter(([, n]) => n > max).sort(([a], [b]) => a.localeCompare(b)));
}

/** The folders wider than allowed: new over `max`, or wider than their baseline. [{ folder, now, was }]. */
export function widened(wide, baseline = {}) {
  return Object.entries(wide).filter(([f, n]) => !(f in baseline) || n > baseline[f]).map(([folder, now]) => ({ folder, now, was: baseline[folder] ?? null }));
}
