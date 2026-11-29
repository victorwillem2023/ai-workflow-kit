// The picture of one change, for the owner before a build and after it (workflow/tools/picture.mjs): the app's main parts as
// boxes, the links between them from the imports, and what this change touches marked: orange where it changes, green dashed
// where it is new, a red arrow for a link the project's layer rules do not allow. Written as a Mermaid flowchart (lib/diagram.mjs
// draws it in the portal, GitHub draws it too), with the plain facts under it that say whether the change fits. Pure.
import { MAX_WORDS } from './diagram.mjs';

/** The part a file belongs to: its first two folders under a root ("src/core"), or its first folder ("tools"). */
export function partOf(file) {
  const segs = String(file).split('/');
  return segs.length >= 3 ? segs.slice(0, 2).join('/') : segs.length === 2 ? segs[0] : '.';
}

const SEP = '\t';
// a part's plain name by its folder's: what it does, as a person would say it (the project's own names in "parts" win)
const PLAIN = { web: 'Screens', ui: 'Screens', client: 'Screens', frontend: 'Screens', app: 'The app', pages: 'Pages', components: 'Screen parts',
  core: "The app's rules", domain: "The app's rules", rules: "The app's rules", server: 'Server', api: 'Server', backend: 'Server',
  data: 'Saved data', db: 'Saved data', store: 'Saved data', storage: 'Saved data', pipeline: 'Processing steps', jobs: 'Background jobs',
  workers: 'Background jobs', lib: 'Shared helpers', utils: 'Shared helpers', shared: 'Shared helpers', scripts: 'Scripts', tools: 'Tools',
  variants: 'Design tries', infra: 'Hosting setup', config: 'Settings' };
const folderOf = (part) => (part === '.' ? 'top folder' : part.split('/').pop());
const base = (f) => f.split('/').pop();
const plural = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);
const list = (xs) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs.at(-1));

/** What a spec's "Extends:" line says: { seam, kind } (kind: the new one), or null for none or a line not filled in. */
export function extendsOf(line) {
  const t = String(line ?? '').trim();
  if (!t || /^none\b/i.test(t) || /^</.test(t)) return null;
  const fresh = /^a new seam:\s*(.+)$/i.exec(t);
  if (fresh) return { seam: fresh[1].trim(), kind: null, fresh: true };
  const m = /^([^,]+?)(?:,\s*a new kind:\s*(.+))?$/i.exec(t);
  return m ? { seam: m[1].trim(), kind: m[2]?.trim() ?? null } : null;
}

/**
 * The picture and its facts.
 *   files    every code file of the project (paths); imports: Map file -> the project files it imports
 *   changed  the files the change touches that exist; fresh: the ones it adds
 *   links    after the build: [{ from, to }] file links the change adds; wrong: [{ file, target, rule, why }] links the rules forbid
 *   seam     { name, kinds: [], kind, part } when the change adds a kind to (or changes) a kind of thing the app has several of
 *   hot      [{ file, changes, lines, max }] touched files changed often or near their size limit
 *   names    the project's own names for its parts ({ "src/pipeline": "Route building" }, "parts" in the config)
 *   most     the most boxes
 */
export function changePicture({ files = [], imports = new Map(), changed = [], fresh = [], links = [], wrong = [], seam = null, hot = [], names = {}, most = 10, others = [], gone = [] } = {}) {
  // a change that touches no part of the app (a test, a doc, the kit's own tools) has no picture: one sentence says so
  const nameOf = (part) => names[part] ?? PLAIN[folderOf(part)] ?? folderOf(part);
  // in a sentence: "the screens", "the app's rules"; a project's own name as it wrote it
  const said = (part) => names[part] ?? (PLAIN[folderOf(part)] ? 'the ' + PLAIN[folderOf(part)].replace(/^The /, '').replace(/^\w/, (c) => (c === c.toUpperCase() && PLAIN[folderOf(part)].startsWith('The ') ? c : c.toLowerCase())) : 'the ' + folderOf(part) + ' folder');
  const kept = new Set(files.map(partOf));
  if (!changed.length && !fresh.length && gone.every((f) => !kept.has(partOf(f)))) {
    const removed = [...new Set(gone.map(partOf))];
    const facts = removed.length ? ['It removes the last code of ' + removed.map(said).join(', ') + ', and changes no other part of the app.']
      : others.length ? ['No part of the app changes: only ' + others.join(', ') + '.'] : ['Nothing changes yet.'];
    return { mermaid: null, touched: [], shown: [], facts };
  }
  const sizes = new Map();
  for (const f of files) sizes.set(partOf(f), (sizes.get(partOf(f)) ?? 0) + 1);
  const touchedBy = new Map();
  const slot = (f) => { const p = partOf(f); if (!touchedBy.has(p)) touchedBy.set(p, { changed: [], fresh: [] }); return touchedBy.get(p); };
  for (const f of changed) slot(f).changed.push(f);
  for (const f of fresh) slot(f).fresh.push(f);
  // a deleted file counts in its part; a part the change removes whole is said, not drawn
  for (const f of gone) if (sizes.has(partOf(f))) slot(f).changed.push(f);
  const removed = [...new Set(gone.map(partOf).filter((p) => !sizes.has(p)))];
  // the links between parts as they are today (the imports of the files the change does not add)
  const weight = new Map();
  const add = (a, b) => { if (a === b) return; const k = a + SEP + b; weight.set(k, (weight.get(k) ?? 0) + 1); };
  for (const [f, tos] of imports) for (const t of tos) add(partOf(f), partOf(t));
  const before = new Set(weight.keys());
  for (const l of links) add(partOf(l.from), partOf(l.to));
  // the parts shown: the touched ones first, then their neighbours by how much they are linked
  const touched = [...touchedBy.keys()];
  const near = new Map();
  for (const [k, w] of weight) {
    const [a, b] = k.split(SEP);
    if (touchedBy.has(a) && !touchedBy.has(b)) near.set(b, (near.get(b) ?? 0) + w);
    if (touchedBy.has(b) && !touchedBy.has(a)) near.set(a, (near.get(a) ?? 0) + w);
  }
  const room = Math.max(0, most - touched.length - (seam ? 1 : 0));
  const shown = [...touched, ...[...near].sort((x, y) => y[1] - x[1]).slice(0, room).map(([p]) => p)];
  // a box: its plain name, then in small print its folder and what changes there, counted (the files are listed under the picture)
  const label = (p) => {
    const t = touchedBy.get(p);
    const what = !t ? plural(sizes.get(p) ?? 0, 'file') : [t.changed.length ? t.changed.length + ' changed' : '', t.fresh.length ? t.fresh.length + ' new' : ''].filter(Boolean).join(', ');
    return nameOf(p) + '<br>' + (nameOf(p).toLowerCase() === folderOf(p).toLowerCase() ? what : folderOf(p) + ': ' + what);
  };
  // a box's name by its place in the list: two folders that differ only in a - and a _ stay two boxes
  const idOf = (part) => 'p' + shown.indexOf(part);
  const out = ['flowchart LR'];
  for (const p of shown) {
    const t = touchedBy.get(p);
    const cls = !t ? '' : t.changed.length ? ':::changed' : ':::new';
    out.push('  ' + idOf(p) + '["' + label(p).replace(/"/g, '#quot;') + '"]' + cls);
  }
  const bad = new Map();
  for (const v of wrong) bad.set(partOf(v.file) + SEP + partOf(v.target), v);
  const styles = [];
  let n = 0;
  for (const k of weight.keys()) {
    const [a, b] = k.split(SEP);
    if (!shown.includes(a) || !shown.includes(b)) continue;
    if (bad.has(k)) { out.push('  ' + idOf(a) + ' -->|breaks a rule| ' + idOf(b)); styles.push('  linkStyle ' + n + ' stroke:#d33,stroke-width:3px'); }
    else if (!before.has(k)) { out.push('  ' + idOf(a) + ' ==>|new| ' + idOf(b)); styles.push('  linkStyle ' + n + ' stroke:#2e8b57'); }
    else out.push('  ' + idOf(a) + ' --> ' + idOf(b));
    n++;
  }
  if (seam) {
    const kinds = (seam.kinds ?? []).filter((k) => k !== seam.kind);
    // the kinds named while the box keeps within its words, the rest as …
    const tail = seam.kind ? ['+ ' + seam.kind + ' (new)'] : [];
    const room = MAX_WORDS - seam.name.split(' ').length - tail.join(' ').split(' ').filter(Boolean).length;
    let named = kinds.slice();
    while (named.length && named.join(', ').split(' ').length + (named.length < kinds.length ? 1 : 0) > room) named = named.slice(0, -1);
    const row = named.join(', ') + (named.length < kinds.length ? (named.length ? ' …' : '…') : '');
    const title = seam.name.charAt(0).toUpperCase() + seam.name.slice(1);
    const rows = [title, ...(row ? [row] : []), ...tail];
    out.push('  kinds["' + rows.join('<br>').replace(/"/g, '#quot;') + '"]:::' + (seam.kind || seam.fresh ? 'new' : 'changed'));
    const home = seam.part && shown.includes(seam.part) ? seam.part : touched[0];
    if (home) { out.push('  ' + idOf(home) + ' -.- kinds'); n++; }
  }
  out.push('  classDef changed stroke:#d08700,stroke-width:3px', '  classDef new stroke:#2e8b57,stroke-width:2px,stroke-dasharray:5 4', ...styles);
  // the facts the owner judges it by, in plain words: what it adds, what it changes, what breaks a rule and why that matters
  const facts = [];
  const all = new Set([...sizes.keys(), ...touched]).size;
  if (seam?.kind) {
    const others = (seam.kinds ?? []).filter((k) => k !== seam.kind);
    facts.push('It adds ' + seam.kind + ' to the ' + seam.name + (others.length ? ', beside ' + list(others.slice(0, 4)) + (others.length > 4 ? ' and ' + (others.length - 4) + ' more' : '') : '') + '.');
  } else if (seam?.fresh) facts.push('It starts something the app will have several kinds of: ' + seam.name + '.');
  else if (seam) facts.push('It changes what all the ' + seam.name + ' have in common.');
  facts.push("It changes " + touched.length + " of the app's " + all + " parts" + (touched.length ? ': ' + list(touched.map(said)) : '') + '.');
  const known = new Set(files);
  const newParts = touched.filter((p) => !sizes.has(p) || (!touchedBy.get(p).changed.length && sizes.get(p) === touchedBy.get(p).fresh.filter((f) => known.has(f)).length));
  if (newParts.length) facts.push('A new part: ' + list(newParts.map(said)) + '.');
  for (const v of [...bad.values()].slice(0, 3)) {
    facts.push('**Breaks a rule:** a link from ' + said(partOf(v.file)) + ' to ' + said(partOf(v.target)) + '.' + (v.why ? ' ' + v.why.replace(/\.?$/, '.') : '') + ' (' + base(v.file) + ' uses ' + base(v.target) + '; the rule: ' + v.rule + ')');
  }
  const newer = [...weight.keys()].filter((k) => !before.has(k) && !bad.has(k)).map((k) => 'a link from ' + k.split(SEP).map(said).join(' to '));
  if (newer.length) facts.push('New: ' + newer.join('; ') + '.');
  for (const h of hot) {
    const why = [h.changes ? 'changed ' + plural(h.changes, 'time') + ' in the last 3 months' : '', h.lines && h.max ? h.lines + ' lines of the ' + h.max + ' a file may have' : ''].filter(Boolean).join(', and ');
    facts.push('A file that is costly to change: ' + base(h.file) + ', ' + why + '.');
  }
  if (removed.length) facts.push('It removes the last code of ' + list(removed.map(said)) + '.');
  return { mermaid: out.join('\n'), facts, touched, shown };
}

/**
 * The picture of the whole app, for the portal's "How the app is built": its main parts (the biggest and most linked, at most
 * 'most' boxes), what each needs, the kinds of things it has several of (seams), and its rules with why each is there.
 *   seams [{ name, kinds: [], part }]   rules [{ name, why }]   hot [{ file, changes }] the files changed most lately
 */
export function appPicture({ files = [], imports = new Map(), seams = [], rules = [], wrong = [], hot = [], names = {}, most = 10 } = {}) {
  const nameOf = (part) => names[part] ?? PLAIN[folderOf(part)] ?? folderOf(part);
  const said = (part) => names[part] ?? (PLAIN[folderOf(part)] ? 'the ' + PLAIN[folderOf(part)].replace(/^The /, '').replace(/^\w/, (c) => (PLAIN[folderOf(part)].startsWith('The ') ? c : c.toLowerCase())) : 'the ' + folderOf(part) + ' folder');
  const sizes = new Map();
  for (const f of files) sizes.set(partOf(f), (sizes.get(partOf(f)) ?? 0) + 1);
  const weight = new Map();
  for (const [f, tos] of imports) for (const t of tos) { const a = partOf(f), b = partOf(t); if (a !== b) weight.set(a + SEP + b, (weight.get(a + SEP + b) ?? 0) + 1); }
  const links = new Map();
  for (const [k, w] of weight) for (const p of k.split(SEP)) links.set(p, (links.get(p) ?? 0) + w);
  const shownSeams = seams.slice(0, 2);
  const ranked = [...sizes.keys()].sort((a, b) => (sizes.get(b) + (links.get(b) ?? 0)) - (sizes.get(a) + (links.get(a) ?? 0)));
  const shown = ranked.slice(0, Math.max(1, most - shownSeams.length));
  const idOf = (part) => 'p' + shown.indexOf(part);
  const out = ['flowchart LR'];
  for (const p of shown) out.push('  ' + idOf(p) + '["' + (nameOf(p) + '<br>' + (nameOf(p).toLowerCase() === folderOf(p).toLowerCase() ? '' : folderOf(p) + ': ') + plural(sizes.get(p), 'file')).replace(/"/g, '#quot;') + '"]');
  // a link one of the project's rules forbids is red, as in the picture of a change
  const bad = new Map(wrong.map((v) => [partOf(v.file) + SEP + partOf(v.target), v]));
  const styles = [];
  let n = 0;
  for (const k of weight.keys()) {
    const [a, b] = k.split(SEP);
    if (!shown.includes(a) || !shown.includes(b)) continue;
    if (bad.has(k)) { out.push('  ' + idOf(a) + ' -->|breaks a rule| ' + idOf(b)); styles.push('  linkStyle ' + n + ' stroke:#d33,stroke-width:3px'); } else out.push('  ' + idOf(a) + ' --> ' + idOf(b));
    n++;
  }
  shownSeams.forEach((s, i) => {
    const title = s.name.charAt(0).toUpperCase() + s.name.slice(1);
    let named = (s.kinds ?? []).slice();
    while (named.length && title.split(' ').length + named.join(', ').split(' ').length + (named.length < (s.kinds ?? []).length ? 1 : 0) > MAX_WORDS) named = named.slice(0, -1);
    const row = named.join(', ') + (named.length < (s.kinds ?? []).length ? ' …' : '');
    out.push('  k' + i + '["' + (title + (row.trim() ? '<br>' + row.trim() : '')).replace(/"/g, '#quot;') + '"]');
    if (s.part && shown.includes(s.part)) out.push('  ' + idOf(s.part) + ' -.- k' + i);
  });
  out.push(...styles);
  const facts = [];
  const rest = ranked.length - shown.length;
  facts.push("The app's " + plural(ranked.length, 'part') + (rest ? ', the ' + shown.length + ' biggest shown (' + plural(rest, 'smaller one') + ' left out)' : '') + ':');
  for (const p of shown) {
    const needs = [...weight.keys()].filter((k) => k.startsWith(p + SEP)).map((k) => k.split(SEP)[1]).filter((b) => shown.includes(b));
    facts.push('  - **' + nameOf(p) + '** (' + folderOf(p) + ', ' + plural(sizes.get(p), 'file') + ')' + (needs.length ? ': needs ' + list(needs.map(said)) : '') + '.');
  }
  for (const s of seams) facts.push('**' + s.name.charAt(0).toUpperCase() + s.name.slice(1) + '**: ' + ((s.kinds ?? []).length ? list(s.kinds) : 'none yet') + '. A new one adds its own file and keeps what they all have in common.');
  for (const v of [...bad.values()].slice(0, 3)) facts.push('**Breaks a rule today:** a link from ' + said(partOf(v.file)) + ' to ' + said(partOf(v.target)) + '. (' + base(v.file) + ' uses ' + base(v.target) + '; the rule: ' + v.rule + ')');
  for (const r of rules) facts.push('**A rule:** ' + (r.why ? r.why.replace(/\.?$/, '.') + ' (' + r.name + ')' : r.name + '.'));
  if (hot.length) facts.push('Changed most in the last 3 months: ' + hot.slice(0, 3).map((h) => base(h.file) + ' (' + plural(h.changes, 'time') + ')').join(', ') + '.');
  return { mermaid: out.join('\n'), facts };
}

/** The whole-app page (Markdown). */
export function appPage({ mermaid, facts }) {
  return ['# How the app is built', '', "Made from the code as it is now. An arrow: that part needs the one it points to. A dashed line: the kinds of something that part holds.", '',
    '~~~mermaid', mermaid, '~~~', '', ...facts.map((f) => (f.startsWith('  - ') ? f : '- ' + f)), ''].join('\n');
}

/** The picture's page (Markdown): the picture, how to read it, what it shows, and the files folded under it. */
export function picturePage({ topic, built = false, mermaid, facts, files = [], diffstat = new Map() }) {
  // as planned, a link to each file as it is now; as built, the files are in the session folder, which the portal does not serve
  const rows = files.map((f) => '- ' + (built ? '\x60' + f.path + '\x60' : '[' + f.path + '](' + f.path + ')') + ' ' + (f.fresh ? '(new)' : f.gone ? '(deleted)' : '(changes)') + (diffstat.has(f.path) ? ': ' + diffstat.get(f.path) : ''));
  return ['# What ' + topic + ' changes' + (built ? ', as built' : ', as planned'), '',
    (built ? 'Made from what was built.' : 'Made from the plan, before anything is built.') + (mermaid ? " An arrow: that part needs the one it points to. Orange: changes. Green, dashed: new. Red: breaks one of the project's rules." : ''), '',
    ...(mermaid ? ['~~~mermaid', mermaid, '~~~', ''] : []), ...facts.map((f) => '- ' + f), '',
    '<details><summary>The files (' + files.length + ')</summary>', '', ...(rows.length ? rows : ['- none named yet']), '', '</details>', ''].join('\n');
}
