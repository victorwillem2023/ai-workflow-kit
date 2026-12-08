// Rust files for a change's steps in words (lib/steps.mjs): each function with its key (`Graph.grow` inside `impl Graph`), its `///`
// comment as its title (else its name in words) and its code less comments and spacing, so a new, changed, moved or removed
// function is told. Its steps are not read aloud: that needs a Rust parser; the builder's Step says them (new:/changed:/same:).
// Pure: text in.
import { split, titleOf } from './codereader.mjs';

/** Rust's files. */
export const isRust = (f) => /\.rs$/.test(f);

// the text with comments, strings and characters blanked to spaces (same length), so braces and `fn` are only the code's;
// `keep`: strings and characters kept as written (to compare bodies: an edit inside a string is a change)
function blank(t, keep = false) {
  let out = '', i = 0;
  const sp = (s) => s.replace(/[^\n]/g, ' '), str = (s) => (keep ? s : sp(s));
  while (i < t.length) {
    const c = t[i], n = t[i + 1];
    if (c === '/' && n === '/') { const e = t.indexOf('\n', i); const j = e < 0 ? t.length : e; out += sp(t.slice(i, j)); i = j; continue; }
    if (c === '/' && n === '*') { let d = 1, j = i + 2; while (j < t.length && d) { if (t[j] === '/' && t[j + 1] === '*') { d++; j += 2; } else if (t[j] === '*' && t[j + 1] === '/') { d--; j += 2; } else j++; } out += sp(t.slice(i, j)); i = j; continue; }
    const raw = /^b?r(#*)"/.exec(t.slice(i, i + 40));
    if (raw && !/[\w]/.test(t[i - 1] ?? '')) { const close = '"' + raw[1]; const e = t.indexOf(close, i + raw[0].length); const j = e < 0 ? t.length : e + close.length; out += str(t.slice(i, j)); i = j; continue; }
    if (c === '"' || (c === 'b' && n === '"' && !/\w/.test(t[i - 1] ?? ''))) { let j = i + (c === 'b' ? 2 : 1); while (j < t.length && t[j] !== '"') j += t[j] === '\\' ? 2 : 1; out += str(t.slice(i, j + 1)); i = j + 1; continue; }
    // a character ('a', '\n', '\u{1F600}'), not a lifetime ('a in <'a>): a closing quote within a few characters
    const ch = c === "'" ? /^'(?:\\(?:u\{[0-9a-fA-F]{1,6}\}|x[0-9a-fA-F]{2}|.)|[^\\'\n])'/u.exec(t.slice(i, i + 12)) : null;
    if (ch) { out += str(ch[0]); i += ch[0].length; continue; }
    out += c; i++;
  }
  return out;
}

// where the brace at `at` closes (the blanked text has no braces in strings or comments)
const closing = (b, at) => { let d = 0; for (let i = at; i < b.length; i++) { if (b[i] === '{') d++; else if (b[i] === '}' && --d === 0) return i; } return b.length - 1; };

/** A Rust file's functions: [{ key, name, title, body, steps: [], noSteps: true }]; a function inside another is part of it. */
export function rustFunctions(text) {
  const t = String(text ?? ''), b = blank(t), code = blank(t, true);
  // the blocks a function's key is named by: impl Graph, impl Trait for Graph, trait Store, mod tests
  const owners = [];
  for (const m of b.matchAll(/\b(impl|trait|mod)\b([^{;]*)\{/g)) {
    // its generics, nested as deep as they go, left out
    let head = m[2], was;
    do { was = head; head = head.replace(/<[^<>]*>/g, ''); } while (head !== was);
    const name = m[1] === 'impl' ? (/\bfor\s+([\w:]+)/.exec(head)?.[1] ?? /^\s*([\w:]+)/.exec(head)?.[1]) : /^\s*(\w+)/.exec(head)?.[1];
    // a trait's impl keeps its trait, generics and all: impl From<u8> for X and impl From<u16> for X hold two fn from
    const trait = m[1] === 'impl' && /\bfor\b/.test(m[2]) ? m[2].split(/\bfor\b/)[0].replace(/^\s*(?:<[^{]*?>\s*)?/, '').replace(/\s+/g, '').split('::').pop() : '';
    const open = m.index + m[0].length - 1;
    if (name) owners.push({ name: name.split('::').pop() + (trait ? ` (${trait})` : ''), from: open, to: closing(b, open) });
  }
  const fns = [];
  for (const m of b.matchAll(/\bfn\s+(\w+)/g)) {
    // its body: the first { before a ; (a fn in a trait with no body ends at its ;)
    let j = m.index + m[0].length, depth = 0;
    for (; j < b.length; j++) { const c = b[j]; if (c === '(' || c === '<' || c === '[') depth++; else if (c === ')' || c === '>' || c === ']') depth = Math.max(0, depth - 1); else if (depth === 0 && (c === '{' || c === ';')) break; }
    if (b[j] !== '{') continue;
    const end = closing(b, j);
    if (fns.some((f) => m.index > f.from && m.index < f.to)) continue;
    const own = owners.filter((o) => m.index > o.from && m.index < o.to).sort((x, y) => y.from - x.from)[0];
    // its /// lines right above it (attributes and blank lines between are fine)
    // (only for a fn that starts its line: one on its impl's line has none of its own)
    const above = t.slice(0, m.index).split('\n');
    const lead = above.pop();
    const doc = [];
    const startsLine = /^\s*(?:(?:pub(?:\([^)]*\))?|async|unsafe|const|default|extern(?:\s+"[^"]*")?)\s+)*$/.test(lead);
    for (let k = above.length - 1; startsLine && k >= 0; k--) { const l = above[k].trim(); if (l.startsWith('///')) doc.unshift(l.replace(/^\/\/\/\s?/, '')); else if (l.startsWith('#[') || l === '' && !doc.length) continue; else break; }
    const name = m[1], base = own ? own.name + '.' + name : name;
    // the same key twice (a fn in two cfg branches): numbered in order
    const key = fns.some((f) => f.key === base) ? `${base} #${fns.filter((f) => f.key === base || f.key.startsWith(`${base} #`)).length + 1}` : base;
    fns.push({ from: m.index, to: end, key, name, title: titleOf(doc.join(' ').replace(/`/g, '')) ?? split(name), body: code.slice(m.index, end + 1).replace(/\s+/g, ' ').trim(), steps: [], noSteps: true });
  }
  return fns.map(({ from, to, ...f }) => f);
}
