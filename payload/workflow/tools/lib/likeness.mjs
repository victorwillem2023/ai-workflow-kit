// The repeats the gate's copy check cannot see (no I/O here; lib/anatomy.mjs reads them per flow):
//   repeated rules  a named number or list of numbers written in more than one file (`STEP_BACK = [0, 0.04, 0.1]` and the same
//                   list inline elsewhere), or one name given different values in two files: a rule with two homes
//   look-alikes     two functions that share most of their code but are not the same: one job written twice, drifting apart
import { functionsIn } from './funclen.mjs';

const isTestFile = (f) => /(^|\/)(tests?|__tests__|spec)\/|\.(test|spec)\.[a-z]+$|_test\.(go|py)$|(^|\/)test_[^/]+\.py$/.test(f);
// a constant: `const NAME = 42`, `export const LIMITS = [3, 5, 8]`, `NAME = 0.5` (Python), `const NAME: f64 = 2.5;` (Rust, Go)
const NAMED = /^\s*(?:export\s+)?(?:pub\s+)?(?:const|let|static|final)?\s*([A-Z][A-Z0-9_]{2,}|[a-z][a-zA-Z0-9]*(?:Max|Min|Limit|Steps?|Km|M|Factor|Ratio))\s*(?::\s*[\w\[\]<>&]+)?\s*=\s*(-?\d[\d_.]*|\[\s*-?\d[\d_.\s,-]*\])\s*;?\s*(?:\/\/.*|#.*)?$/;
const LIST = /\[\s*(-?\d[\d_.]*\s*,\s*){2,}-?\d[\d_.]*\s*\]/g;
const TRIVIAL = new Set(['0', '1', '2', '-1', '[0, 1]', '[0, 0]']);
const norm = (v) => v.replace(/_/g, '').replace(/\s+/g, '').replace(/,/g, ', ');

/** The rules written twice: [{ what, value, places: [{ file, line, name? }] }]: one name in two files, or one list of numbers. */
export function repeatedRules(files) {
  const byValue = new Map(), byName = new Map();
  const add = (m, k, p) => m.set(k, [...(m.get(k) ?? []), p]);
  for (const [file, text] of files) {
    if (isTestFile(file)) continue;
    text.split('\n').forEach((l, i) => {
      const n = NAMED.exec(l);
      if (n && !TRIVIAL.has(norm(n[2]))) { add(byValue, norm(n[2]), { file, line: i + 1, name: n[1] }); add(byName, n[1], { file, line: i + 1, value: norm(n[2]) }); return; }
      for (const m of l.matchAll(LIST)) add(byValue, norm(m[0]), { file, line: i + 1 });
    });
  }
  const inFiles = (ps) => new Set(ps.map((p) => p.file)).size;
  // a list of numbers written twice is one rule with two homes; a single number shared by two names is a coincidence (150 m, 150 ms)
  const lists = [...byValue].filter(([v, ps]) => v.startsWith('[') && inFiles(ps) >= 2)
    .map(([value, places]) => ({ what: 'the same list of numbers in two files', value, places }));
  const names = [...byName].filter(([, ps]) => inFiles(ps) >= 2).map(([name, places]) => ({
    what: new Set(places.map((p) => p.value)).size >= 2 ? `${name} has different values` : `${name} is written in two files`, value: name, places }));
  return [...names, ...lists];
}

const tokens = (text) => text.replace(/\/\/.*$|#.*$/gm, '').split(/[^\w$]+/).filter(Boolean);
const shingles = (t, k = 4) => new Set(t.slice(0, Math.max(0, t.length - k + 1)).map((_, i) => t.slice(i, i + k).join(' ')));

/** The functions of `minLines` or more in `files` (tests left out), each with its four-word runs. */
function functionsOf(files, minLines) {
  const fns = [];
  for (const [file, text] of files) {
    if (isTestFile(file)) continue;
    const lines = text.split('\n');
    for (const f of functionsIn(file, text)) {
      if (f.to - f.from + 1 < minLines) continue;
      const body = lines.slice(f.from, f.to + 1).join('\n');
      fns.push({ file, name: f.name, line: f.from + 1, to: f.to + 1, body: body.replace(/\s+/g, ' '), set: shingles(tokens(body)) });
    }
  }
  return fns;
}

/**
 * Functions of `minLines` or more that share `min` (0.6) of their four-word runs but are not the same:
 * [{ a: { file, name, line }, b: { ... }, alike }], most alike first, at most `max`. Words common to many functions are skipped.
 */
export function lookAlikes(files, { minLines = 8, min = 0.6, max = 40 } = {}) {
  const fns = functionsOf(files, minLines);
  const index = new Map();
  fns.forEach((fn, i) => { for (const s of fn.set) index.set(s, [...(index.get(s) ?? []), i]); });
  const shared = new Map();
  for (const ids of index.values()) {
    if (ids.length < 2 || ids.length > 20) continue;
    for (let x = 0; x < ids.length; x++) for (let y = x + 1; y < ids.length; y++) { const k = `${ids[x]}|${ids[y]}`; shared.set(k, (shared.get(k) ?? 0) + 1); }
  }
  const out = [];
  for (const [k, n] of shared) {
    const [a, b] = k.split('|').map(Number).map((i) => fns[i]);
    const alike = n / Math.min(a.set.size, b.set.size);
    const inside = a.file === b.file && a.line <= b.to && b.line <= a.to; // one function inside the other
    if (alike >= min && a.body !== b.body && !inside) out.push({ a: { file: a.file, name: a.name, line: a.line }, b: { file: b.file, name: b.name, line: b.line }, alike: Math.round(alike * 100) / 100 });
  }
  return out.sort((x, y) => y.alike - x.alike).slice(0, max);
}

/** The lines a `git diff -U0` adds, by file: Map file -> Set of line numbers in the new file. */
export function addedRanges(diff) {
  const out = new Map();
  let file = null;
  for (const line of String(diff ?? '').split('\n')) {
    if (line.startsWith('+++ ')) { file = line.startsWith('+++ b/') ? line.slice(6) : null; continue; }
    const m = file && /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (!m) continue;
    const set = out.get(file) ?? new Set();
    for (let i = 0; i < (m[2] === undefined ? 1 : Number(m[2])); i++) set.add(Number(m[1]) + i);
    out.set(file, set);
  }
  return out;
}

/**
 * Reuse before new, on what a change adds (the gate's advice): a function it adds (its first line and 80 % of its lines) that looks
 * like one already there, and a named number or list it adds with the value another file already holds (one name with two
 * values is two rules, not a copy). `files`: Map path -> text of
 * every code file; `added`: addedRanges() (a new file: all its lines). [{ what, fresh: { file, line, name }, home: { file, line, name } }]
 */
export function reuseFindings(files, added, { minLines = 8, min = 0.6, max = 5, keep = () => true } = {}) {
  // new: its first line and four in five of its lines are added (an old function a fix rewrote keeps its first line)
  const isNew = (file, from, to) => { const s = added.get(file); if (!s?.has(from)) return false; let n = 0; for (let i = from; i <= to; i++) if (s.has(i)) n++; return n * 5 >= (to - from + 1) * 4; };
  const fns = functionsOf(files, minLines);
  const fresh = fns.filter((f) => isNew(f.file, f.line, f.to));
  const out = [];
  if (fresh.length) {
    const df = new Map(); // how many functions hold each run: a run most of them hold says nothing
    for (const f of fns) for (const s of f.set) df.set(s, (df.get(s) ?? 0) + 1);
    for (const n of fresh) {
      const best = fns.filter((o) => o !== n && !fresh.includes(o) && o.body !== n.body).map((o) => {
        let shared = 0;
        for (const s of n.set) if (o.set.has(s) && (df.get(s) ?? 0) <= 20) shared++;
        return { o, alike: shared / Math.max(1, Math.min(n.set.size, o.set.size)) };
      }).filter((x) => x.alike >= min).sort((a, b) => b.alike - a.alike)[0];
      if (best) out.push({ what: `${n.name} looks like ${best.o.name} (${Math.round(best.alike * 100)}% alike)`, fresh: { file: n.file, line: n.line, name: n.name }, home: { file: best.o.file, line: best.o.line, name: best.o.name } });
    }
  }
  for (const r of repeatedRules(files)) {
    const isAdded = (p) => added.get(p.file)?.has(p.line);
    const mine = r.places.find(isAdded);
    // the home holds the same value (one name with two values is two rules; a third file with the same value is the copy's home)
    const home = mine && r.places.find((p) => !isAdded(p) && p.file !== mine.file && (p.value === undefined || p.value === mine.value));
    // one copy, one line: a named list matches both by its name and by its numbers
    if (mine && home && !out.some((x) => x.fresh.file === mine.file && x.fresh.line === mine.line)) out.push({ what: `${r.value.startsWith('[') ? `the list ${r.value}` : r.value} is written again`, fresh: mine, home });
  }
  // the ones kept (keep: withoutOwnHome) before the cut, so findings let go never hide one cut off behind them
  return out.filter(keep).slice(0, max);
}


/** The findings whose new code says why it keeps its own home: an `own home: <why>` comment on its line, the three above, or above its doc comment. */
export function withoutOwnHome(found, readText) {
  return found.filter((x) => {
    const text = readText(x.fresh.file);
    if (text == null) return true;
    const all = text.split('\n');
    let from = Math.max(0, x.fresh.line - 4);
    // up over the comment lines and decorators right above it (a doc block), at most 20
    while (from > 0 && from > x.fresh.line - 24 && /^\s*(\/\/|\/\*|\*|#|@)/.test(all[from - 1])) from--;
    const ls = all.slice(from, x.fresh.line);
    return !ls.some((l) => /own home:\s*\S/i.test(l));
  });
}

/** The gate's lines for reuseFindings() that fail: each names the home, and how to keep the new one apart. */
export const reuseFails = (found) => found.map((x) => `${x.fresh.file}:${x.fresh.line} ${x.what}, whose home is ${x.home.file}:${x.home.line}${x.home.name ? ` (${x.home.name})` : ''}`);
