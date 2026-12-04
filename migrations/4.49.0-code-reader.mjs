// Kit 4.49.0: the change page reads the changed code aloud with Babel's parser (@babel/parser, workflow/tools/lib/codereader.mjs),
// which the install line now adds. Only the kit's tools use it (workflow/** is outside knip's view), so the project's knip
// settings list it as used on purpose: without that, knip calls it an unused package and the gate fails once it is installed.
// knip.json(c) and .knip.json(c) are edited as written, package.json's "knip" key too; a knip config in code (knip.ts, ...)
// gets a line to add it by hand. Settings that list it already are left as they are.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const PKG = '@babel/parser';

/** A knip config's text (JSON, or JSON with comments) with the parser among the packages it does not flag; null when it lists
 * it already, or the text cannot be read safely. */
export function knipWithReader(text) {
  // the top-level list only (a workspace's own list is not the root's), as written, one more name at its end
  const at = [...text.matchAll(/("ignoreDependencies"\s*:\s*\[)([^\]]*)\]/g)].find((m) => depthAt(text, m.index) === 1);
  if (at) {
    if (at[2].includes(JSON.stringify(PKG))) return null;
    const items = at[2].replace(/\s*$/, '');
    return text.slice(0, at.index) + at[1] + items + (items.trim() && !items.trim().endsWith(',') ? ', ' : items.trim() ? ' ' : '') + JSON.stringify(PKG) + ']' + text.slice(at.index + at[0].length);
  }
  let cfg;
  try { cfg = JSON.parse(text); } catch { return null; }
  if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg) || 'ignoreDependencies' in cfg) return null;
  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  return JSON.stringify({ ...cfg, ignoreDependencies: [PKG] }, null, 2).replace(/\n/g, nl) + nl;
}

/** How many braces are open at a place in the text, strings and comments left out. */
function depthAt(text, end) {
  let d = 0;
  for (let i = 0; i < end; i++) {
    const c = text[i];
    if (c === '"') { for (i++; i < end && text[i] !== '"'; i++) if (text[i] === '\\') i++; }
    else if (c === '/' && text[i + 1] === '/') { while (i < end && text[i] !== '\n') i++; }
    else if (c === '/' && text[i + 1] === '*') { i = text.indexOf('*/', i + 2); if (i < 0) return -1; i++; }
    else if (c === '{') d++;
    else if (c === '}') d--;
  }
  return d;
}

/** package.json's text with the parser in its "knip" settings, or null when it has none or lists it already. */
export function packageWithReader(text) {
  let pkg;
  try { pkg = JSON.parse(text); } catch { return null; }
  const k = pkg?.knip;
  if (!k || typeof k !== 'object' || Array.isArray(k)) return null;
  const list = k.ignoreDependencies;
  if (list !== undefined && (!Array.isArray(list) || list.includes(PKG))) return null;
  const nl = text.includes('\r\n') ? '\r\n' : '\n', indent = /^[ \t]+/m.exec(text)?.[0] ?? '  ';
  return JSON.stringify({ ...pkg, knip: { ...k, ignoreDependencies: [...(list ?? []), PKG] } }, null, indent).replace(/\n/g, nl) + (text.endsWith('\n') ? nl : '');
}

export default {
  version: '4.49.0',
  what: "the change page's code reader",
  phase: 'before',
  run({ target }) {
    const said = [];
    for (const f of ['knip.json', 'knip.jsonc', '.knip.json', '.knip.jsonc']) {
      const at = join(target, f);
      if (!existsSync(at)) continue;
      const text = readFileSync(at, 'utf8'), next = knipWithReader(text);
      if (next) { writeFileSync(at, next); said.push(f + ': @babel/parser counts as used (the change page reads the changed code aloud with it)'); }
      else if (!text.includes(JSON.stringify(PKG))) said.push(f + ': add "' + PKG + '" to ignoreDependencies by hand (the change page reads the changed code aloud with it; knip would call it unused)');
    }
    const pkgAt = join(target, 'package.json');
    const pkg = existsSync(pkgAt) ? packageWithReader(readFileSync(pkgAt, 'utf8')) : null;
    if (pkg) { writeFileSync(pkgAt, pkg); said.push('package.json: its knip settings count @babel/parser as used (the change page reads the changed code aloud with it)'); }
    const code = ['knip.ts', 'knip.js', 'knip.mjs', 'knip.cjs', 'knip.config.ts', 'knip.config.js', 'knip.config.mjs'].find((f) => existsSync(join(target, f)));
    if (code && !readFileSync(join(target, code), 'utf8').includes(PKG)) said.push(code + ': add "' + PKG + '" to ignoreDependencies by hand (the change page reads the changed code aloud with it; knip would call it unused)');
    return said.length ? { said } : {};
  },
};
