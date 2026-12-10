// The baseline in parts: --update-baseline --take <parts> records only the named parts (a card accepts its own exceptions, not
// what other changes left unrecorded), and --unrecorded (npm run health) names what the baseline does not record yet.

/** Each part a card can take, and the baseline keys it writes. */
export const PARTS = {
  sizes: ['sizes', 'sizeMeasure', 'allowed', 'reasons'], boundaries: ['boundaries'], docs: ['docs'], naming: ['naming'],
  modules: ['modules'], owns: ['owns'], moduleShape: ['moduleShape'], ruleRows: ['ruleRows'], functions: ['functions'],
  ratchets: ['ratchets'], shapes: ['shapes'], width: ['width'], seams: ['seams'], copies: ['copies'], cycles: ['cycles'],
  folderCycles: ['folderCycles'], budget: ['budget'], untested: ['untested'], depths: ['depths'], quality: ['quality'],
};

/** The parts named after --take ("modules,seams"): { parts } or { error } for a name that is not a part. */
export function takeParts(text) {
  const names = (text ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!names.length || names.some((n) => n.startsWith('--'))) return { error: `--take needs the parts to record: --take <part,part> (${Object.keys(PARTS).join(', ')})` };
  const unknown = names.filter((n) => !(n in PARTS));
  if (unknown.length) return { error: `--take: no part called ${unknown.join(', ')}; the parts are ${Object.keys(PARTS).join(', ')}` };
  return { parts: new Set(names) };
}

/** The baseline with only the taken parts from `next` (a key `next` no longer has is dropped), the rest as it was. */
export function withParts(baseline, next, parts) {
  const out = { ...baseline };
  for (const p of parts) for (const k of PARTS[p]) { if (k in next) out[k] = next[k]; else delete out[k]; }
  return out;
}

/**
 * What `next` (today's code, counted as --update-baseline would) has that `baseline` does not record: one line per new entry
 * or risen number, by part. What shrank or went away is left out: that is free. `key`: a list line as compared (a circle in
 * another order is the same one: lib/structure.mjs groupKey).
 */
export function unrecorded(baseline, next, key = (x) => x) {
  const out = [];
  for (const [part, keys] of Object.entries(PARTS)) {
    const k = keys[0];
    if (!(k in next)) continue;
    const was = baseline[k], now = next[k];
    if (k === 'quality') { if (now?.pass != null && was?.pass != null && now.pass < was.pass) out.push({ part, line: `quality score ${was.pass} -> ${now.pass}` }); continue; }
    if (was == null) { const n = Array.isArray(now) ? now.length : Object.keys(now ?? {}).length; if (n) out.push({ part, line: `no count recorded yet (${n} today)` }); continue; }
    if (Array.isArray(now)) { const had = new Set(was.map(key)); for (const x of now) if (!had.has(key(x))) out.push({ part, line: String(x) }); continue; }
    for (const [name, n] of Object.entries(now ?? {})) {
      if (typeof n === 'number' && n > (was[name] ?? 0)) out.push({ part, line: `${name} ${was[name] ?? 'new'} -> ${n}` });
    }
  }
  return out;
}
