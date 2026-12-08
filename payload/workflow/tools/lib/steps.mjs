// What a change's text says about each changed file, its "step" (lib/changetext.mjs): its functions new, changed, moved or
// gone, the one that changed most read aloud in order against before (lib/codereader.mjs), where the code it lost went; and from
// the imports, the way a request goes through the changed files and what leans on each one. Pure: texts and imports in.
import { compareSteps, readFunctions } from './codereader.mjs';
import { isRust, rustFunctions } from './rustreader.mjs';

/**
 * Each file's functions against before. files: [{ path, was: old text | null, now: text | null }]. Gives { [path]: { fns:
 * [{ key, title, st: 'new' | 'changed' | 'moved' | 'movedChanged' | 'removed', from }], order: { key, title, st, steps:
 * [{ d, t, st, was }], gone: [t], quiet } | null, moved: [{ from, same, changed: [title] }] } }. A function that left one changed
 * file and is found in another, the same, has moved; with its name only, it moved and changed.
 */
export function changeSteps(parse, files, words) {
  const per = files.map((f) => {
    // Rust: its functions only (lib/rustreader.mjs); the rest through the parser
    const fnsOf = (t) => (isRust(f.path) ? rustFunctions(t) : parse ? readFunctions(parse, f.path, t, words) : null);
    const A = f.was == null ? [] : fnsOf(f.was), B = f.now == null ? [] : fnsOf(f.now);
    // a side the reader could not read: the file is said to be unread, not to have no functions
    // nothing compared, so nothing is said to be gone or moved
    return !A || !B ? { ...f, A: [], B: [], unread: true } : { ...f, A, B, unread: false };
  });
  const left = [];
  for (const f of per) { const keys = new Set(f.B.map((x) => x.key)); for (const o of f.A) if (!keys.has(o.key)) left.push({ ...o, from: f.path, used: false }); }
  const out = {};
  for (const f of per) {
    const old = new Map(f.A.map((x) => [x.key, x])), fns = [];
    for (const fn of f.B) {
      const o = old.get(fn.key);
      if (o) { if (o.body !== fn.body) fns.push({ fn, st: 'changed', was: o }); continue; }
      // (only between files of one language: a Rust fn and a TypeScript function of one name are not one moved)
      const kin = (l) => isRust(l.from) === isRust(f.path);
      const same = left.find((l) => l.body === fn.body && l.from !== f.path && !l.used && kin(l));
      if (same) { same.used = f.path; fns.push({ fn, st: 'moved', from: same.from }); continue; }
      const named = left.find((l) => l.name === fn.name && l.from !== f.path && !l.used && kin(l));
      if (named) { named.used = f.path; fns.push({ fn, st: 'movedChanged', from: named.from, was: named }); continue; }
      fns.push({ fn, st: 'new' });
    }
    out[f.path] = { fns, unread: f.unread };
  }
  for (const f of per) {
    const o = out[f.path], keys = new Set(f.B.map((x) => x.key));
    const gone = f.A.filter((x) => !keys.has(x.key) && !left.some((l) => l.from === f.path && l.key === x.key && l.used));
    // the one that changed most, read in order: the most steps among the new and changed
    const pick = o.fns.filter((x) => x.st !== 'moved').sort((a, b) => b.fn.steps.length - a.fn.steps.length)[0];
    let order = null;
    // (a function whose steps are not read, as Rust's, has no order to show)
    if (pick && !pick.fn.noSteps) {
      // compared and kept whole (a written step may name any of them); the page shows the first 40 and counts the rest
      const c = compareSteps(pick.was?.steps ?? null, pick.fn.steps);
      order = { key: pick.fn.key, title: pick.fn.title, st: pick.st, steps: c.steps, more: Math.max(0, c.steps.length - 40), changed: c.steps.filter((s) => s.st !== 'same').length, total: c.steps.length, gone: c.gone, quiet: pick.st !== 'new' && !c.gone.length && c.steps.every((s) => s.st === 'same') };
    }
    const from = new Map();
    for (const x of o.fns) if (x.st === 'moved' || x.st === 'movedChanged') { const m = from.get(x.from) ?? { from: x.from, same: 0, changed: [] }; if (x.st === 'moved') m.same++; else m.changed.push(x.fn.title); from.set(x.from, m); }
    out[f.path] = {
      fns: [...o.fns.map((x) => ({ key: x.fn.key, title: x.fn.title, st: x.st, ...(x.from ? { from: x.from } : {}) })), ...gone.map((x) => ({ key: x.key, title: x.title, st: 'removed' }))],
      order, moved: [...from.values()], unread: o.unread,
      // where the code that left it went: a file emptied by a split says so, not that nothing changed
      movedOut: [...left.filter((l) => l.from === f.path && l.used).reduce((m, l) => m.set(l.used, (m.get(l.used) ?? 0) + 1), new Map())].map(([to, n]) => ({ to, n })),
    };
  }
  return out;
}

/** Who imports each file: the imports turned round. */
export function importersOf(imports) {
  const by = new Map();
  for (const [f, tos] of imports) for (const t of tos) { if (!by.has(t)) by.set(t, []); by.get(t).push(f); }
  return by;
}

/**
 * The way a request goes through the change: the import chain that passes the most changed files (at least two), from the
 * screen a person uses when one leads to it. [{ path, changed }] from the top down, or null. imports: Map file -> [files];
 * changed: Set; screen(f): a file of the screens.
 */
export function wayThrough(imports, changed, screen, { depth = 6, budget = 20000 } = {}) {
  const up = importersOf(imports);
  // the files from which a changed one can be reached: the only ones worth walking into
  const reach = new Set(changed), queue = [...changed];
  while (queue.length) for (const f of up.get(queue.shift()) ?? []) if (!reach.has(f)) { reach.add(f); queue.push(f); }
  let best = null, spent = 0;
  const walk = (f, path, n) => {
    if (++spent > budget) return;
    if (!best || n > best.n || (n === best.n && path.length < best.path.length)) best = { n, path: [...path] };
    if (path.length > depth) return;
    for (const t of imports.get(f) ?? []) if (reach.has(t) && !path.includes(t)) { path.push(t); walk(t, path, n + (changed.has(t) ? 1 : 0)); path.pop(); }
  };
  for (const c of changed) walk(c, [c], 1);
  if (!best || best.n < 2) return null;
  // trim the unchanged tail, then lead in from a screen within four steps up
  const path = best.path.slice(0, best.path.findLastIndex((f) => changed.has(f)) + 1);
  const seen = new Map([[path[0], null]]), q = [path[0]];
  let top = screen(path[0]) ? path[0] : null;
  while (q.length && !top) { const f = q.shift(); let d = 0; for (let x = f; seen.get(x); x = seen.get(x)) d++; if (d >= 4) continue; for (const u of up.get(f) ?? []) if (!seen.has(u)) { seen.set(u, f); if (screen(u)) { top = u; break; } q.push(u); } }
  const lead = [];
  if (top && top !== path[0]) for (let x = top; x && x !== path[0]; x = seen.get(x)) lead.push(x);
  return [...lead, ...path].map((f) => ({ path: f, changed: changed.has(f) }));
}

/** What leans on a file: the screens that reach it (up to five steps up), the files that import it, and those it imports. */
export function leaning(file, imports, up, screen, max = 6) {
  const seen = new Set([file]), q = [[file, 0]], screens = screen(file) ? [file] : [];
  while (q.length && screens.length < max) { const [f, d] = q.shift(); if (d >= 5) continue; for (const u of up.get(f) ?? []) if (!seen.has(u)) { seen.add(u); if (screen(u)) screens.push(u); q.push([u, d + 1]); } }
  return { seen: screens.slice(0, max), askedBy: (up.get(file) ?? []).slice(0, max), asks: (imports.get(file) ?? []).slice(0, max) };
}
