// The values a change moved, read from the code (the change page's figures, lib/changepage.mjs): each top-level setting
// (const NAME = a number, a sum of numbers, a text, yes or no) before and after, with its unit from its name and its title
// from the comment over it. A figure is drawn only from these; the builder may name one, never give its numbers. Pure: texts in.

// the number a setting's sum gives: digits and + - * / ( ) only, nothing run; undefined for anything else
function sum(raw) {
  const toks = raw.replace(/_/g, '').match(/\d+(?:\.\d+)?|\.\d+|\S/g) ?? [];
  let i = 0;
  const atom = () => { const t = toks[i++]; if (t === '(') { const v = add(); return toks[i++] === ')' ? v : NaN; } if (t === '-') return -atom(); return /^[\d.]/.test(t ?? '') ? Number(t) : NaN; };
  const mul = () => { let v = atom(); while (toks[i] === '*' || toks[i] === '/') v = toks[i++] === '*' ? v * atom() : v / atom(); return v; };
  const add = () => { let v = mul(); while (toks[i] === '+' || toks[i] === '-') v = toks[i++] === '+' ? v + mul() : v - mul(); return v; };
  const v = add();
  return i === toks.length && Number.isFinite(v) ? v : undefined;
}

/** A setting's value as written: a number, a text or yes/no; undefined for anything else (a call, a name, a list). */
export function valueOf(raw) {
  const r = String(raw).trim();
  if (r === 'true' || r === 'false') return r === 'true';
  if (/^'[^'\n]*'$|^"[^"\n]*"$/.test(r)) return r.slice(1, -1);
  return /^[-\d._*/+() ]+$/.test(r) && /\d/.test(r) ? sum(r) : undefined;
}

// a comment's first plain words: no card numbers, cut at the first sentence, short
const firstWords = (c) => { const t = c.replace(/\s*\((?:cards?) #[^)]*\)/g, '').split(/[:;.]\s| — | \(|, (?:so|as|which|or) /)[0].replace(/[.:;]$/, '').replace(/,\s*(?:in\s+)?(?:ms|s|m|km|px|days|min)$/, '').trim(); return t && t.length <= 70 ? t : ''; };

/** The file's top-level settings: Map NAME -> { value, raw, doc }. Only a name in capitals at the start of a line (not inside
 * a function), with a value valueOf reads; doc: the first words of the comment right above it. */
export function settingsOf(text) {
  const out = new Map();
  const lines = String(text ?? '').replace(/\r\n/g, '\n').split('\n');
  lines.forEach((l, i) => {
    // the value ends at ; or a comment, never inside a text ('https://...' is one value)
    const m = /^(?:export\s+)?const\s+([A-Z][A-Z0-9_]*)\s*(?::\s*[\w<>|' ]+)?\s*=\s*('[^'\n]*'|"[^"\n]*"|(?:[^;/'"]|\/(?![/*]))+?)\s*;?\s*(?:\/\/.*|\/\*.*)?$/.exec(l);
    if (!m) return;
    const value = valueOf(m[2]);
    if (value === undefined) return;
    // the comment right above: its last sentence of // lines (a file's opening words over it are not its), or a /** */ block
    // that ends on the line before
    const above = [];
    for (let k = i - 1; k >= 0; k--) {
      const t = lines[k].trim();
      if (/^\/\//.test(t)) {
        const w = t.replace(/^\/\/+\s?/, '');
        if (above.length && /[.!?]$/.test(w)) break;
        above.unshift(w);
        // a block that runs up to the file's top opens the file: the setting's is its last sentence, from the line that starts it
        if (k === 0 || lines.slice(0, k).every((x) => !x.trim() || /^#!/.test(x.trim()))) { let s = above.length - 1; while (s > 0 && /^[a-z]/.test(above[s])) s--; above.splice(0, s); }
        continue;
      }
      if (/\*\/$/.test(t) && /^(?:\/\*|\*)/.test(t)) {
        const block = [];
        for (let j = k; j >= 0; j--) { const u = lines[j].trim(); if (!/^(?:\/\*|\*)/.test(u)) { block.length = 0; break; } block.unshift(u.replace(/^\/\*+\s?|\*\/$|^\*\s?/g, '').trim()); if (/^\/\*/.test(u)) break; }
        above.push(...block);
      }
      break;
    }
    out.set(m[1], { value, raw: m[2].trim(), doc: firstWords(above.filter(Boolean).join(' ')) });
  });
  return out;
}

// a unit from the end of a name, by fixed rules
const UNITS = [['_MS', 'ms'], ['_SECONDS', 's'], ['_S', 's'], ['_MINUTES', 'min'], ['_KMH', 'km/h'], ['_KM', 'km'], ['_M', 'm'], ['_PX', 'px'], ['_DAYS', 'days']];
/** A setting's unit from its name (WARM_WAIT_MS: ms), or ''. */
export const unitOf = (name) => UNITS.find(([end]) => String(name).endsWith(end))?.[1] ?? '';

const round = (v) => String(Number(v.toFixed(v >= 10 ? 1 : 2)));
const PARTS = { 0.5: 'a half', [1 / 3]: 'one third', [2 / 3]: 'two thirds', 0.25: 'a quarter', 0.75: 'three quarters' };
/** A value as the owner reads it: 600 ms as 0.6 s, 600000 ms as 10 min, 10000 m as 10 km, 1/3 as one third, yes/no. */
export function sayValue(v, unit = '') {
  if (typeof v === 'boolean') return v ? 'yes' : 'no';
  if (typeof v === 'string') return '"' + v + '"';
  if (v == null) return 'none';
  const num = (n) => Number(n).toLocaleString('en').replace(/,/g, ' ');
  if (unit === 'ms') return v >= 60000 && v % 60000 === 0 ? round(v / 60000) + ' min' : v >= 1000 || (v > 0 && v % 100 === 0) ? round(v / 1000) + ' s' : num(v) + ' ms';
  if (unit === 's') return v >= 120 && v % 60 === 0 ? round(v / 60) + ' min' : round(v) + ' s';
  if (unit === 'm') return v >= 1000 ? round(v / 1000) + ' km' : num(v) + ' m';
  if (unit) return (Number.isInteger(v) ? num(v) : round(v)) + ' ' + unit;
  const part = Object.entries(PARTS).find(([k]) => Math.abs(Number(k) - v) < 1e-9)?.[1];
  return part ?? (Number.isInteger(v) ? num(v) : round(v));
}

/** The values a change moved or added: files [{ id, path, was, now }] (texts; was null for a new file, now null for a gone one).
 * [{ id, name, was, now, unit, doc }] (was undefined: new; a value that stayed is left out). */
export function valuePairs(files) {
  const out = [];
  for (const f of files) {
    if (f.now == null) continue;
    const A = f.was == null ? new Map() : settingsOf(f.was), B = settingsOf(f.now);
    for (const [name, b] of B) {
      const a = A.get(name);
      if (a && a.value === b.value) continue;
      out.push({ id: f.id, name, was: a ? a.value : undefined, now: b.value, unit: unitOf(name), doc: b.doc || a?.doc || '' });
    }
  }
  return out;
}

/** A figure's title: the builder's words for it (Name:), else the comment over it, else its name in words without its unit. */
export function figureTitle(p, named) {
  const t = named?.get(p.name) || p.doc || p.name.toLowerCase().split('_').filter((w, i, a) => !(i === a.length - 1 && unitOf(p.name) && UNITS.some(([end]) => end === '_' + w.toUpperCase()))).join(' ');
  return t ? t[0].toUpperCase() + t.slice(1) : p.name;
}

/** The numbers a card states that no moved value holds ("1.5 seconds" with no 1500 ms among them): said at the hand-over. */
export function numbersNotRead(text, pairs) {
  const vals = pairs.flatMap((p) => [p.was, p.now].filter((v) => typeof v === 'number').map((v) => ({ v, unit: p.unit })));
  // the value, its units, and as the page writes it (0.6 s, one third as 33%)
  const exact = ({ v }) => [v, v / 1000, v / 60000, v / 3600000, v / 60], shown = ({ v, unit }) => [v * 100, ...(sayValue(v, unit).match(/\d+(?:\.\d+)?/g) ?? []).map(Number)];
  const out = [];
  // 12 500 and 12,500 are one number, as the page writes it; 1,5 is one and a half
  for (const m of String(text ?? '').matchAll(/\d{1,3}(?:[ ,]\d{3})+(?:\.\d+)?(?!\d)|\d+(?:[.,]\d+)?/g)) {
    const n = /^\d{1,3}(?:[ ,]\d{3})+/.test(m[0]) ? Number(m[0].replace(/[ ,]/g, '')) : Number(m[0].replace(',', '.'));
    // the value in its units exactly; as the page shows it, as precise as the card writes it (1.23 s is 1234 ms, 33% a third)
    const near = 0.5 * 10 ** -((/[.,](\d+)$/.exec(m[0])?.[1].length) ?? 0);
    if (!vals.some((x) => exact(x).some((f) => Math.abs(f - n) < 1e-9) || shown(x).some((f) => Math.abs(f - n) < near))) out.push(m[0]);
  }
  return out;
}
