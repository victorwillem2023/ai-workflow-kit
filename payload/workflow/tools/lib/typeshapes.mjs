// Shared types that may not grow optional fields: `shapes` in workflow/config/rules.json, each "<file>#<Type>" or a whole "<file>"
// (every interface and object type in it), and each seam's interface (lib/seams.mjs). A field only one kind fills belongs to
// that kind's type: a shared type that keeps gaining `x?:` is a bag every step must ask about. TypeScript only: read from the
// text (comments left out, the fields at the type's own level), no compiler. Pure: the files come in as path -> text.

/** The text with comments blanked and every string's inside blanked (its quotes kept), so a `/*`, a `//` or a brace in a string is no code. */
function bare(text) {
  let out = '', i = 0;
  while (i < text.length) {
    const c = text[i], d = text[i + 1];
    if (c === '/' && d === '*') { const end = text.indexOf('*/', i + 2); const stop = end < 0 ? text.length : end + 2; out += text.slice(i, stop).replace(/[^\n]/g, ' '); i = stop; }
    else if (c === '/' && d === '/') { const end = text.indexOf('\n', i); const stop = end < 0 ? text.length : end; out += ' '.repeat(stop - i); i = stop; }
    else if (c === "'" || c === '"' || c === '`') {
      let j = i + 1;
      while (j < text.length && text[j] !== c && (c === '`' || text[j] !== '\n')) j += text[j] === '\\' ? 2 : 1;
      // a quote left open on its line (one in a regular expression, `/["']/`) ends there: the line break stays
      const closed = j < text.length && text[j] === c;
      out += c + text.slice(i + 1, j).replace(/[^\n]/g, ' ') + (closed ? c : ''); i = closed ? j + 1 : j;
    } else { out += c; i++; }
  }
  return out;
}
const HEAD = /\b(interface|type)\s+([A-Za-z_$][\w$]*)/g;
// a declaration starts its statement (`export`, `declare` before it at most): never `import type X`, `{ type X }` or `export type { X }`
const STARTS = /(?:^|[;{}])\s*(?:export\s+)?(?:declare\s+)?(?:default\s+)?$/;
const IN_LIST = /\b(?:import|export)\s*(?:type\s*)?\{[^}]*$/; // inside `import { ... }` or `export { ... }`
// a line that starts another statement: a type alias with no object ends before it (code written without semicolons)
const NEXT = /^\s*(?:export\s+|declare\s+)*(?:default|type|interface|const|let|var|function|class|enum|import|namespace|async)\b/;
const OPTIONAL = /^\s*(?:readonly\s+)?(?:['"][^'"]+['"]|[A-Za-z_$][\w$]*)\s*\?\s*[:(]/;

/** Where the declaration's own `{` is (after its name), or -1 when it has none: generics and `extends A<B>` are stepped over. */
function bodyStart(src, from, kind) {
  let angle = 0, paren = 0, seenEq = kind === 'interface';
  for (let i = from; i < src.length; i++) {
    const c = src[i];
    if (c === '<') angle++;
    else if (c === '>' && src[i - 1] !== '=') angle = Math.max(0, angle - 1);
    else if (c === '(') paren++;
    else if (c === ')') paren = Math.max(0, paren - 1);
    else if (angle || paren) continue;
    else if (c === '=' && !seenEq) seenEq = true;
    else if (c === '{') return seenEq ? i : -1;
    else if (c === ';') return -1;
    else if (c === '\n' && seenEq && kind === 'type' && NEXT.test(src.slice(i + 1, src.indexOf('\n', i + 1) < 0 ? undefined : src.indexOf('\n', i + 1)))) return -1;
  }
  return -1;
}

/** The text of a body at its own level, with what is nested (objects, parameter lists) blanked out. */
function ownLevel(src, open) {
  let depth = 1, paren = 0, own = '';
  for (let i = open + 1; i < src.length && depth > 0; i++) {
    const c = src[i];
    if (c === '{') depth++;
    else if (c === '}') depth--;
    else if (c === '(') paren++;
    else if (c === ')') paren = Math.max(0, paren - 1);
    if (depth === 1 && c !== '}') own += paren && /[;,\n]/.test(c) ? ' ' : c;
    else if (depth > 1 && c === '{' && depth === 2) own += ' ';
  }
  return own;
}

/** The interfaces and object types a file declares: { name: optional field count }. */
export function typeShapes(text) {
  const src = bare(String(text ?? ''));
  const out = {};
  for (const m of src.matchAll(HEAD)) {
    const [, kind, name] = m;
    const before = src.slice(Math.max(0, src.lastIndexOf('\n', m.index - 1) + 1), m.index);
    if (!STARTS.test(before) || IN_LIST.test(before)) continue;
    const open = bodyStart(src, m.index + m[0].length, kind);
    if (open < 0) continue;
    // an interface declared twice is one type (TypeScript merges them): its fields add up
    out[name] = (out[name] ?? 0) + ownLevel(src, open).split(/[;,\n]/).filter((p) => OPTIONAL.test(p)).length;
  }
  return out;
}

/** The entries to read: the config's `shapes` and each seam's interface (whole file). */
export const shapeEntries = (shapes = [], seams = []) => [...new Set([...(shapes ?? []), ...(seams ?? []).map((s) => s.interface).filter(Boolean)])];

/** Each listed type's optional field count: { "<file>#<Type>": n }, and the entries that name nothing: [entry]. */
export function optionalCounts(files, entries = []) {
  const counts = {}, missing = [];
  for (const e of entries) {
    const [file, type] = String(e).split('#');
    const text = files.get(file);
    const shapes = text == null ? {} : typeShapes(text);
    if (type) { if (type in shapes) counts[`${file}#${type}`] = shapes[type]; else missing.push(e); }
    else if (text == null) missing.push(e);
    else for (const [name, n] of Object.entries(shapes)) counts[`${file}#${name}`] = n;
  }
  return { counts, missing };
}

/**
 * The types with more optional fields than the baseline: [{ name, was, now }]. A type the baseline does not have yet (a seam's
 * interface written since, a rename) passes once, named by `newShapes`, and the next --update-baseline holds it from there.
 */
export function grownShapes(counts, baseline) {
  if (!baseline) return [];
  return Object.entries(counts).filter(([k, n]) => k in baseline && n > baseline[k]).map(([name, now]) => ({ name, was: baseline[name], now }));
}

/** The types not in the baseline yet that have optional fields: [{ name, now }] (said by the gate, so none comes in unseen). */
export const newShapes = (counts, baseline) => (baseline ? Object.entries(counts).filter(([k, n]) => !(k in baseline) && n > 0).map(([name, now]) => ({ name, now })) : []);
