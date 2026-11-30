// Pictures in the docs: a Mermaid flowchart (the text GitHub draws too) drawn as SVG here, with no package and no network, so the
// portal shows it offline. Only the simple part of Mermaid: "flowchart LR" or "TD", boxes, arrows with a label, classDef/class
// (stroke, width, dashes), linkStyle (an arrow's colour) and click links. Anything else (a subgraph, a sequence diagram) gives
// null: the portal then shows the text, and GitHub still draws it. Pure: text in, text out.

const OPEN = [['([', '])', 'stadium'], ['[(', ')]', 'store'], ['((', '))', 'circle'], ['[[', ']]', 'rect'], ['[', ']', 'rect'], ['(', ')', 'round'], ['{', '}', 'diamond'], ['>', ']', 'rect']];
const EDGE = /^\s*(-\.+->|-\.+-|={2,}>|={3,}|-{2,}>|-{3,}|--\s*([^-|>][^|>]*?)\s*-->|-\.\s*([^.>][^>]*?)\s*\.->|==\s*([^=>][^>]*?)\s*==>)\s*(?:\|([^|]*)\|)?\s*/;
// a box's name: letters, digits and _ (a - would swallow the arrow in A-->B)
// a dash inside a name is allowed (user-api), but not one that starts an arrow (A-->B)
const ID = /^\s*([A-Za-z0-9_]+(?:-(?![-.>])[A-Za-z0-9_]+)*)/;
const COLOR = /^(?:#[0-9a-fA-F]{3,8}|[a-zA-Z]{3,20})$/;

/** A label as lines: <br> breaks it, quotes and entities as Mermaid writes them. */
const labelLines = (s) => String(s).replace(/^"|"$/g, '').replace(/#quot;/g, '"').replace(/&amp;/g, '&').split(/<br\s*\/?>/i).map((l) => l.trim());

/** One box at the start of s: { id, label?, shape?, cls?, rest } or null. */
function nodeAt(s) {
  const id = ID.exec(s);
  if (!id) return null;
  let rest = s.slice(id[0].length), label, shape;
  const open = OPEN.find(([o]) => rest.startsWith(o));
  if (open) {
    rest = rest.slice(open[0].length);
    let end;
    if (rest.startsWith('"')) { const q = rest.indexOf('"', 1); if (q < 0) return null; end = rest.indexOf(open[1], q); }
    else end = rest.indexOf(open[1]);
    if (end < 0) return null;
    label = rest.slice(0, end).trim();
    shape = open[2];
    rest = rest.slice(end + open[1].length);
  }
  const cls = /^:::([\w-]+)/.exec(rest);
  if (cls) rest = rest.slice(cls[0].length);
  return { id: id[1], label, shape, cls: cls?.[1], rest };
}

/** Style text ("stroke:#c33,stroke-width:3px") as the few properties drawn: { stroke, width, dash }. */
function styleOf(text) {
  const out = {};
  for (const part of String(text).split(',')) {
    const [k, v] = part.split(':').map((x) => x?.trim());
    if (k === 'stroke' && COLOR.test(v ?? '')) out.stroke = v;
    if (k === 'stroke-width' && /^\d+(\.\d+)?(px)?$/.test(v ?? '')) out.width = parseFloat(v);
    if (k === 'stroke-dasharray' && /^[\d\s.]+$/.test(v ?? '')) out.dash = v;
    if (k === 'fill' && COLOR.test(v ?? '')) out.fill = v;
  }
  return out;
}

/** A flowchart's boxes and arrows: { dir, nodes: Map, edges, links }, or null when it is not the simple kind drawn here. */
export function parseFlowchart(text) {
  // a line each; a closing ; is taken off (never split inside a line: a label may hold an entity like #quot;)
  const lines = String(text).replace(/\r\n?/g, '\n').split('\n').map((l) => l.replace(/%%.*$/, '').trim().replace(/;$/, '').trim()).filter(Boolean);
  const head = /^(?:flowchart|graph)(?:\s+(LR|RL|TD|TB|BT))?$/.exec(lines[0] ?? '');
  if (!head) return null;
  const dir = ['TD', 'TB', 'BT'].includes(head[1]) ? 'TD' : 'LR';
  const nodes = new Map(), edges = [], classes = {}, links = {};
  const touch = (n) => {
    const was = nodes.get(n.id) ?? { id: n.id, lines: [n.id], shape: 'rect', cls: [] };
    if (n.label !== undefined) { was.lines = labelLines(n.label); was.shape = n.shape; }
    if (n.cls) was.cls.push(n.cls);
    nodes.set(n.id, was);
  };
  for (const line of lines.slice(1)) {
    let m;
    if (/^(?:subgraph|end$|direction\s)/.test(line)) return null;
    if ((m = /^classDef\s+([\w-]+)\s+(.+)$/.exec(line))) { classes[m[1]] = styleOf(m[2]); continue; }
    if ((m = /^class\s+([\w,\s-]+?)\s+([\w-]+)$/.exec(line))) { for (const id of m[1].split(',')) { const n = nodes.get(id.trim()); if (n) n.cls.push(m[2]); } continue; }
    if (/^linkStyle\s+default\b/.test(line)) continue;
    if ((m = /^linkStyle\s+([\d,\s]+)\s+(.+)$/.exec(line))) { for (const i of m[1].split(',')) links[Number(i)] = styleOf(m[2]); continue; }
    if ((m = /^click\s+([\w-]+)\s+(?:href\s+)?"([^"]+)"/.exec(line))) { const n = nodes.get(m[1]); // a link to the web or a path in the project; never another scheme (javascript:, data:)
      if (n && (/^https?:\/\//i.test(m[2]) || !/^[a-z][\w+.-]*:/i.test(m[2]))) n.href = m[2]; continue; }
    if (/^(?:style|accTitle|accDescr)\b/.test(line)) continue;
    // a chain: A[..] -->|label| B(..) --> C
    let s = line, prev = nodeAt(s);
    if (!prev) return null;
    touch(prev);
    s = prev.rest;
    while (s.trim()) {
      const e = EDGE.exec(s);
      if (!e) return null;
      const next = nodeAt(s.slice(e[0].length));
      if (!next) return null;
      touch(next);
      const op = e[1];
      edges.push({ from: prev.id, to: next.id, label: (e[5] ?? e[2] ?? e[3] ?? e[4] ?? '').trim(), dashed: op.startsWith('-.'), thick: op.startsWith('='), arrow: op.endsWith('>') });
      prev = next;
      s = next.rest;
    }
  }
  edges.forEach((e, i) => { e.style = links[i] ?? {}; });
  for (const n of nodes.values()) n.style = Object.assign({}, ...n.cls.map((c) => classes[c] ?? {}));
  return { dir, nodes, edges };
}

/** How many boxes a Mermaid flowchart has, and its longest label in words; a flowchart with groups is measured without them,
 * and another kind of picture (a class or data diagram) is not measured: { boxes: 0, words: 0 }. */
export function diagramSize(text) {
  const f = parseFlowchart(text) ?? parseFlowchart(String(text).split(/\r?\n/).filter((l) => !/^\s*(?:subgraph\b|end\s*;?\s*$|direction\s)/.test(l)).join('\n'));
  if (!f) {
    // a flowchart in Mermaid this file does not draw (A & B, <-->): its names counted loosely, so the size rule still holds
    if (!/^\s*(?:flowchart|graph)\b/.test(String(text))) return { boxes: 0, words: 0 };
    const ids = new Set();
    for (const line of String(text).split(/\r?\n/).slice(1)) {
      if (/^\s*(?:subgraph|end\b|direction|classDef|class\s|linkStyle|click|style|%%)/.test(line)) continue;
      for (const piece of line.split(/\s*(?:<?[-=.]{2,}>?|&)\s*(?:\|[^|]*\|)?\s*/)) { const id = /^\s*([\w-]+)/.exec(piece); if (id) ids.add(id[1]); }
    }
    return { boxes: ids.size, words: 0 };
  }
  return { boxes: f.nodes.size, words: Math.max(0, ...[...f.nodes.values()].map((n) => n.lines.join(' ').split(/\s+/).filter(Boolean).length)) };
}

/** The pictures in a Markdown text: [{ line, text }] for each mermaid code block. */
export function diagramsIn(md) {
  const out = [], lines = String(md).replace(/\r\n?/g, '\n').split('\n');
  for (let i = 0; i < lines.length; i++) {
    const f = /^\s*(\x60{3,}|~{3,})\s*mermaid\s*$/.exec(lines[i]);
    if (!f) continue;
    const body = [];
    let j = i + 1;
    for (; j < lines.length && !lines[j].trim().startsWith(f[1]); j++) body.push(lines[j]);
    out.push({ line: i + 1, text: body.join('\n') });
    i = j;
  }
  return out;
}

export const MAX_BOXES = 12;
export const MAX_WORDS = 8;

/** What makes a picture hard to read, a line each ("docs/X.md:12: 15 boxes ..."), for the gate's docs check. */
export function diagramProblems(docs, { known = new Set() } = {}) {
  const out = [];
  for (const [doc, text] of docs) {
    // known: the pictures as they were before this change (an old one is left alone until it is changed)
    for (const d of diagramsIn(text).filter((p) => !known.has(p.text.trim()))) {
      const { boxes, words } = diagramSize(d.text);
      if (boxes > MAX_BOXES) out.push(doc + ':' + d.line + ': a picture with ' + boxes + ' boxes: at most ' + MAX_BOXES + ', one idea a picture (split it, or leave out what this one is not about)');
      if (words > MAX_WORDS) out.push(doc + ':' + d.line + ': a box of ' + words + ' words: at most ' + MAX_WORDS + ' (the rest goes in the text under the picture)');
    }
  }
  return out;
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const CH = 7.4, LINE = 18, PADX = 14, PADY = 10, STACK = 26;

/** Layers by the longest path from the start (arrows back are left out), then the order in each layer by its neighbours. */
function layout(f) {
  const ids = [...f.nodes.keys()], out = new Map(ids.map((id) => [id, []])), seen = new Set(), on = new Set(), back = new Set();
  f.edges.forEach((e, i) => out.get(e.from).push([e.to, i]));
  const visit = (id) => { seen.add(id); on.add(id); for (const [to, i] of out.get(id)) { if (on.has(to)) back.add(i); else if (!seen.has(to)) visit(to); } on.delete(id); };
  for (const id of ids) if (!seen.has(id)) visit(id);
  const layer = new Map(ids.map((id) => [id, 0]));
  for (let k = 0; k < ids.length; k++) // a line with no arrowhead (a box that belongs with another) keeps both in one layer, one under the other
  for (let k = 0; k < ids.length; k++) f.edges.forEach((e, i) => { if (!back.has(i) && e.from !== e.to) layer.set(e.to, Math.max(layer.get(e.to), layer.get(e.from) + (e.arrow ? 1 : 0))); });
  const layers = [];
  for (const id of ids) (layers[layer.get(id)] ??= []).push(id);
  for (let sweep = 0; sweep < 4; sweep++) {
    const pos = new Map(layers.flatMap((l) => l.map((id, i) => [id, i])));
    for (const l of layers) {
      const bary = (id) => { const n = f.edges.filter((e) => e.to === id || e.from === id).map((e) => pos.get(e.to === id ? e.from : e.to)); return n.length ? n.reduce((a, b) => a + b, 0) / n.length : pos.get(id); };
      l.sort((a, b) => bary(a) - bary(b));
    }
  }
  // a box joined by a line with no arrowhead sits right under its partner, so the line between them crosses no other box
  // several under one box keep the order they were written in
  const under = new Map();
  for (const e of f.edges) {
    if (e.arrow || layer.get(e.from) !== layer.get(e.to)) continue;
    const l = layers[layer.get(e.from)];
    l.splice(l.indexOf(e.to), 1);
    l.splice(l.indexOf(e.from) + 1 + (under.get(e.from) ?? 0), 0, e.to);
    under.set(e.from, (under.get(e.from) ?? 0) + 1);
  }
  // a box that hangs under its partner does not count when a layer is centred: the arrows' row stays straight
  const hangs = new Set(f.edges.filter((e) => !e.arrow && layer.get(e.from) === layer.get(e.to)).map((e) => e.to));
  return { layers: layers.filter(Boolean), back, layer, hangs };
}

/** A flowchart as SVG, or null when it is not the simple kind (see parseFlowchart). */
export function diagramSvg(text) {
  const f = parseFlowchart(text);
  if (!f || !f.nodes.size) return null;
  const { layers, back, layer, hangs } = layout(f);
  const size = (n) => {
    let w = Math.max(...n.lines.map((l) => l.length)) * CH + PADX * 2, h = n.lines.length * LINE + PADY * 2;
    if (n.shape === 'diamond') { w *= 1.4; h *= 1.5; }
    if (n.shape === 'store') h += 10;
    if (n.shape === 'circle') w = h = Math.max(w, h);
    return { w: Math.max(w, 56), h };
  };
  for (const n of f.nodes.values()) Object.assign(n, size(n));
  const lr = f.dir === 'LR';
  // room between layers for the longest arrow label, so a label never covers its arrow
  const GAP = 60 + Math.max(0, ...f.edges.map((e) => (e.label ? e.label.length * 6.6 + 24 : 0)));
  // the layer's depth across (its widest box in LR) and each layer's length along
  const across = layers.map((l) => Math.max(...l.map((id) => (lr ? f.nodes.get(id).w : f.nodes.get(id).h))));
  const length = (l) => l.reduce((s, id) => s + (lr ? f.nodes.get(id).h : f.nodes.get(id).w), 0) + STACK * (l.length - 1);
  const along = layers.map((l) => length(l.filter((id) => !hangs.has(id)).length ? l.filter((id) => !hangs.has(id)) : l));
  const longest = Math.max(...along);
  let at = 10;
  layers.forEach((l, li) => {
    let p = 10 + (longest - along[li]) / 2;
    for (const id of l) {
      const n = f.nodes.get(id);
      if (lr) { n.x = at + (across[li] - n.w) / 2; n.y = p; p += n.h + STACK; } else { n.y = at + (across[li] - n.h) / 2; n.x = p; p += n.w + STACK; }
    }
    at += across[li] + GAP;
  });
  let TOP = 0, W = Math.max(...[...f.nodes.values()].map((n) => n.x + n.w)) + 10, H = Math.max(...[...f.nodes.values()].map((n) => n.y + n.h)) + 10;
  const stroke = (st, base = 1.5) => (st.stroke ? ' stroke="' + esc(st.stroke) + '"' : '') + ' stroke-width="' + (st.width ?? base) + '"' + (st.dash ? ' stroke-dasharray="' + esc(st.dash) + '"' : '');
  const parts = [], heads = new Map();
  // an arrowhead per colour (a marker does not take its line's colour everywhere): the default one follows the theme
  const head = (color) => { const key = color ?? ''; if (!heads.has(key)) heads.set(key, 'arrow' + heads.size); return heads.get(key); };
  f.edges.forEach((e, i) => {
    const a = f.nodes.get(e.from), b = f.nodes.get(e.to);
    let x1, y1, x2, y2, d, lx, ly;
    if (lr) { x1 = a.x + a.w; y1 = a.y + a.h / 2; x2 = b.x; y2 = b.y + b.h / 2; } else { x1 = a.x + a.w / 2; y1 = a.y + a.h; x2 = b.x + b.w / 2; y2 = b.y; }
    const boxes = [...f.nodes.values()];
    if (layer.get(e.from) === layer.get(e.to) && e.from !== e.to) {
      // two boxes in one layer: a straight line between their facing sides
      const [p, q] = (lr ? a.y < b.y : a.x < b.x) ? [a, b] : [b, a];
      if (lr) { x1 = p.x + p.w / 2; y1 = p.y + p.h; x2 = q.x + q.w / 2; y2 = q.y; } else { x1 = p.x + p.w; y1 = p.y + p.h / 2; x2 = q.x; y2 = q.y + q.h / 2; }
      if (p !== a) [x1, y1, x2, y2] = [x2, y2, x1, y1];
      d = 'M' + x1 + ',' + y1 + ' L' + x2 + ',' + y2;
    } else if (back.has(i) || (lr ? x2 <= x1 : y2 <= y1)) {
      // an arrow back, or in its own layer: a curve around the outside
      // over the top (a box that belongs with another hangs under it), clear of every box it passes
      if (lr) { x1 = a.x + a.w / 2; y1 = a.y; x2 = b.x + b.w / 2; y2 = b.y; const low = Math.min(y1, y2, ...boxes.filter((n) => n.x + n.w > Math.min(x1, x2) && n.x < Math.max(x1, x2)).map((n) => n.y)) - 30; TOP = Math.min(TOP, low - 16); lx = (x1 + x2) / 2; ly = low + 8; d = 'M' + x1 + ',' + y1 + ' C' + x1 + ',' + low + ' ' + x2 + ',' + low + ' ' + x2 + ',' + y2; }
      else { x1 = a.x + a.w; y1 = a.y + a.h / 2; x2 = b.x + b.w; y2 = b.y + b.h / 2; const right = Math.max(x1, x2, ...boxes.filter((n) => n.y + n.h > Math.min(y1, y2) && n.y < Math.max(y1, y2)).map((n) => n.x + n.w)) + 30; W = Math.max(W, right + 60); lx = right - 8; ly = (y1 + y2) / 2; d = 'M' + x1 + ',' + y1 + ' C' + right + ',' + y1 + ' ' + right + ',' + y2 + ' ' + x2 + ',' + y2; }
    } else if (lr) { const m = (x1 + x2) / 2; d = 'M' + x1 + ',' + y1 + ' C' + m + ',' + y1 + ' ' + m + ',' + y2 + ' ' + x2 + ',' + y2; }
    else { const m = (y1 + y2) / 2; d = 'M' + x1 + ',' + y1 + ' C' + x1 + ',' + m + ' ' + x2 + ',' + m + ' ' + x2 + ',' + y2; }
    const st = { ...(e.dashed ? { dash: '5 4' } : {}), ...(e.thick ? { width: 3 } : {}), ...e.style };
    const color = st.stroke ? ' style="color:' + esc(st.stroke) + '"' : '';
    parts.push('<g class="edge"' + color + '><path d="' + d + '" fill="none" stroke="currentColor"' + stroke({ ...st, stroke: undefined }) + (e.arrow ? ' marker-end="url(#' + head(st.stroke) + ')"' : '') + '/>' +
      (e.label ? (() => { lx ??= (x1 + x2) / 2; ly ??= (y1 + y2) / 2; const w = e.label.length * 6.6 + 10; return '<rect class="tag" x="' + (lx - w / 2) + '" y="' + (ly - 10) + '" width="' + w + '" height="20" rx="4"/><text x="' + lx + '" y="' + (ly + 4) + '" text-anchor="middle" class="small">' + esc(e.label) + '</text>'; })() : '') + '</g>');
  });
  for (const n of f.nodes.values()) {
    const st = n.style ?? {};
    const color = st.stroke ? ' style="color:' + esc(st.stroke) + '"' : '';
    // a fill of its own wins over the theme's box colour (an inline style beats the class)
    const line = stroke({ ...st, stroke: undefined }), s = line + (st.fill ? ' style="fill:' + esc(st.fill) + '"' : '');
    const { x, y, w, h } = n;
    let shape;
    if (n.shape === 'diamond') shape = '<polygon points="' + (x + w / 2) + ',' + y + ' ' + (x + w) + ',' + (y + h / 2) + ' ' + (x + w / 2) + ',' + (y + h) + ' ' + x + ',' + (y + h / 2) + '" class="box" stroke="currentColor"' + s + '/>';
    else if (n.shape === 'store') shape = '<path d="M' + x + ',' + (y + 6) + ' a' + w / 2 + ',6 0 0,0 ' + w + ',0 v' + (h - 12) + ' a' + w / 2 + ',6 0 0,1 ' + -w + ',0 z" class="box" stroke="currentColor"' + s + '/><path d="M' + x + ',' + (y + 6) + ' a' + w / 2 + ',6 0 0,1 ' + w + ',0" fill="none" stroke="currentColor"' + line + '/>';
    else if (n.shape === 'circle') shape = '<circle cx="' + (x + w / 2) + '" cy="' + (y + h / 2) + '" r="' + w / 2 + '" class="box" stroke="currentColor"' + s + '/>';
    else shape = '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (n.shape === 'stadium' ? h / 2 : n.shape === 'round' ? 12 : 5) + '" class="box" stroke="currentColor"' + s + '/>';
    const top = y + h / 2 - (n.lines.length * LINE) / 2 + 13 + (n.shape === 'store' ? 4 : 0);
    const words = n.lines.map((l, i) => '<text x="' + (x + w / 2) + '" y="' + (top + i * LINE) + '" text-anchor="middle"' + (i ? ' class="small"' : '') + '>' + esc(l) + '</text>').join('');
    const g = '<g class="node"' + color + '>' + shape + '</g>' + words;
    parts.push(n.href ? '<a href="' + esc(n.href) + '">' + g + '</a>' : g);
  }
  W = Math.ceil(W); H = Math.ceil(H - TOP); TOP = Math.floor(TOP);
  return '<svg class="diagram" viewBox="0 ' + TOP + ' ' + W + ' ' + H + '" width="' + W + '" role="img" xmlns="http://www.w3.org/2000/svg"><defs>' + [...heads].map(([color, id]) => '<marker id="' + id + '" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z"' + (color ? ' fill="' + esc(color) + '"' : ' class="head"') + '/></marker>').join('') + '</defs>' + parts.join('') + '</svg>';
}
