// Docs that name something that is gone: a repo path in backticks (src/, config/, tests/, scripts/, tools/, docs/)
// or an `npm run <name>` with no such script. Pure: the caller says what exists. Bare names (service.ts) are not checked.
const PATH = /^(?:src|config|tests|scripts|tools|docs)\/\S*$/;
const NPM = /\bnpm run ([A-Za-z0-9:_.-]+)/g;

export function findStaleRefs(docs, exists, npmScripts) {
  const scripts = new Set(npmScripts);
  const out = [];
  for (const [doc, text] of docs) {
    let fenced = false;
    text.split('\n').forEach((raw, i) => {
      const line = i + 1;
      const seen = new Set();
      const add = (ref) => { if (!seen.has(ref)) { seen.add(ref); out.push({ doc, line, ref }); } };
      const npm = (s) => { for (const m of s.matchAll(NPM)) if (!scripts.has(m[1])) add(`npm run ${m[1]}`); };
      if (raw.trimStart().startsWith('```')) { fenced = !fenced; return; }
      if (fenced) { npm(raw); return; }
      for (const m of raw.matchAll(/`([^`]+)`/g)) {
        const span = m[1].trim();
        npm(span);
        if (!PATH.test(span) || /[*<>{}]/.test(span)) continue;
        const path = span.replace(/(?::\d+(?:-\d+)?|#L\d+.*)$/, '');
        if (!exists(path)) add(path);
      }
    });
  }
  return out;
}

export const staleKey = (s) => `${s.doc}|${s.ref}`;
export function newStaleRefs(all, baselineKeys) {
  const known = new Set(baselineKeys);
  return all.filter((s) => !known.has(staleKey(s)));
}

// a path a comment names, from the same roots: "src/core/geo.ts", "tests/geo.test.ts:12", a folder "src/core/climb/"
const COMMENT_PATH = /^((?:src|config|tests|scripts|tools|docs)\/[\w./-]*\w\/?)(?::\d+(?:-\d+)?)?\W*$/;

/** The comment text of one line of code, or null: after the first "//" outside a string (or "#" in a language that writes
 *  comments so, `hash`), a block comment's line ("/*", "*", up to its end "*\/"), or a line starting "# ". */
function commentOf(line, hash = false) {
  const t = line.trim();
  if (/^(?:\/\*+|\*(?!\/))/.test(t)) return t.split('*/')[0];
  if (/^(?:#\s|#!)/.test(t)) return t;
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) { if (ch === '\\') i++; else if (ch === quote) quote = null; continue; }
    if (ch === '"' || ch === "'" || ch === '`') quote = ch;
    else if (ch === '/' && line[i + 1] === '/' && line[i - 1] !== ':') return line.slice(i + 2);
    else if (hash && ch === '#' && /\s/.test(line[i - 1] ?? ' ')) return line.slice(i + 1);
  }
  return null;
}

/** Where a path a file's comment names may be: from the repository's root, and from the root of the app the file is in (`roots`). */
export function placesOf(ref, file, roots = []) {
  return [ref, ...roots.map((r) => String(r).replace(/\/$/, '')).filter((r) => r && file.startsWith(`${r}/`)).map((r) => `${r}/${ref}`)];
}

/**
 * Comments in code that name a path that is gone: [{ doc, line, ref }] (doc: the code file), the shape findStaleRefs gives, so
 * the docs baseline keeps both. Only a word of the comment that is a path under the roots docs are checked for; a word with a
 * glob, a {list} or a <placeholder> in it is not one. Pure: `exists(path)`; `roots`: the apps' roots in a monorepo (placesOf).
 */
export function commentRefs(files, exists, roots = []) {
  const out = [];
  for (const [file, text] of files) {
    String(text ?? '').split('\n').forEach((raw, i) => {
      const c = commentOf(raw, /\.(?:py|sh|rb|r)$/i.test(file));
      if (!c) return;
      const words = c.split(/[\s`'"(),;]+/).filter((w) => !/[*<>{}]/.test(w));
      for (const m of new Set(words.map((w) => COMMENT_PATH.exec(w)?.[1]).filter(Boolean))) {
        if (!placesOf(m, file, roots).some(exists)) out.push({ doc: file, line: i + 1, ref: m });
      }
    });
  }
  return out;
}
