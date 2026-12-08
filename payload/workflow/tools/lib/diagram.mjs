// Pictures in the docs: a Mermaid flowchart (the text GitHub draws) read here, to count its boxes and words (one idea a
// picture). Only the simple part of Mermaid: "flowchart LR" or "TD", boxes, arrows with a label, classDef/class (stroke,
// width, dashes), linkStyle (an arrow's colour) and click links. Anything else (a subgraph, a sequence diagram) gives null. Pure.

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
