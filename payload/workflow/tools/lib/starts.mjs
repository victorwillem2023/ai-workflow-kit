// The rules of "the app starts" check (starts.mjs), pure: which addresses the server claims as a whole folder and which of them
// are also a folder of the page's own files (the route then gets the page's files in the built app, while the dev server still
// serves them: "works on my machine"), and how the check sees that the main screen is up.
const COMMENT = /^\s*(?:\/\/|\*|\/\*|#)/;
const SEG = String.raw`[\w.~-]+`;
// '/map/*', '/map/:rest', '/map/{*any}', '/map/[...slug]': everything under /map/ (a root catch-all like '*' is the page fallback)
const WILD = new RegExp(String.raw`["'\`](\/${SEG}(?:\/${SEG})*)\/(?:\*|:\w|\{|\[\.\.\.)`, 'g');
// pathname.startsWith('/map/'), url.startsWith('/map')
const STARTS = new RegExp(String.raw`startsWith\(\s*["'\`](\/${SEG}(?:\/${SEG})*)\/?["'\`]`, 'g');
// app.use('/map', router): a router mounted on a folder
const MOUNT = new RegExp(String.raw`\.use\(\s*["'\`](\/${SEG}(?:\/${SEG})*)\/?["'\`]\s*,`, 'g');
// /^\/map\//: a pattern that opens with the folder
const FILES_OUT = /\bstatic\b|serveStatic|sendFile|createReadStream|servePage/i;
const PATTERN = /\/\^\\\/([\w.~-]+(?:\\\/[\w.~-]+)*)\\\//g;

// the server's own addresses: claiming all of /api/ is the rule, and a src/web/api/ folder holds fetch helpers the build bundles
const OWN = /^api(?:\/|$)/;

/** The folders the server's code claims every address under, its own /api/ left out: [{ prefix ('map' or 'map/tiles'), line }]. */
export function prefixClaims(text) {
  const out = [];
  text.split('\n').forEach((l, i) => {
    if (COMMENT.test(l)) return;
    const add = (p) => { const prefix = p.replace(/^\/+|\/+$/g, '').replace(/\\\//g, '/'); if (prefix && !OWN.test(prefix) && !out.some((c) => c.prefix === prefix && c.line === i + 1)) out.push({ prefix, line: i + 1 }); };
    // a line that serves files as they are (express.static, serveStatic, sendFile) is how the page's files get out, not a claim
    if (FILES_OUT.test(l)) return;
    for (const re of [WILD, STARTS, PATTERN, MOUNT]) for (const m of l.matchAll(re)) add(m[1]);
  });
  return out;
}

/**
 * The claims that land on a folder of page files: `claims` [{ file, prefix, line }], `folders` the page folders as paths from
 * the project ('src/web/map'), `roots` the folders the page is served from ('src/web/'). One plain line each.
 */
export function overlapLines(claims, folders, roots) {
  const lines = [];
  for (const c of claims) {
    const hit = roots.map((r) => `${r.replace(/\/?$/, '/')}${c.prefix}`).find((d) => folders.includes(d));
    if (hit) lines.push(`${c.file}:${c.line}: the server claims every address under /${c.prefix}/, and ${hit}/ holds the page's own files there, so a request for one of them reaches the route instead (how a page works on the dev server and breaks in the built app). Give the route exact addresses (the server's own under /api/), or move the folder`);
  }
  return lines;
}

/**
 * An expression for the page that is true once the main screen shows: the words or the element `see` names (css:<selector>),
 * else anything a person can see (text, a picture, a drawing).
 */
export function mainScreenShown(see) {
  if (see?.startsWith('css:')) return `(() => { const e = document.querySelector(${JSON.stringify(see.slice(4))}); return !!e && e.getClientRects().length > 0; })()`;
  if (see) return `!!document.body && document.body.innerText.toLowerCase().includes(${JSON.stringify(see.toLowerCase())})`;
  return `(() => { const b = document.body; if (!b) return false; if (b.innerText.trim()) return true;
    return [...b.querySelectorAll('canvas, svg, img, video')].some((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }); })()`;
}

/** Whether the critical walks run too: from pilot on (a prototype's screens change every day; only the start is checked there). */
export const criticalOn = (phase) => phase !== 'prototype';
