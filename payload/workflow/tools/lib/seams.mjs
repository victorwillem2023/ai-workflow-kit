// Seams: the kinds an app has several of (sports, trip types), declared once in workflow/config/code.json and read by the checks the
// kit already has. A seam is { name, interface, implementations, asks, values, flags, door, within }:
//   interface        the file every kind keeps (optional: a seam named before its first kind has none yet)
//   implementations  globs of the kinds' own files; what differs between kinds lives there
//   asks             patterns that ask "which kind is this" (`isBike\\(`, `days > 1`); `values` adds a comparison with each
//                    kind's name (`sport === 'mtb'`, `case 'mtb':`)
//   within           where the asks are counted (default: size.include), always less the implementations, the interface and tests
//   door             a folder only its front door (its index file, the interface) is imported from outside
//   flags            properties anatomy counts in shared steps (`wayUp`)
//   files            more files anatomy reads as the flow's (an old `anatomy.flows` list): never left out of the count, as they
//                    may hold shared steps; a file that is a kind's own goes in `implementations`
// The gate counts the asks outside the implementations as a ratchet (the *seams* check, in every phase: tangling is cheapest to
// stop early), turns a door into a layer rule, and anatomy reads each seam as a flow. Pure: no I/O here.

const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const Q = '[\'"`]';

/** The patterns that ask which kind a thing is: the seam's own, and a comparison with each of its values. */
export function asksOf(seam) {
  const values = (seam.values ?? []).map(esc);
  const v = values.length ? `${Q}(?:${values.join('|')})${Q}` : null;
  return [...(seam.asks ?? []), ...(v ? [`[!=]==?\\s*${v}`, `${v}\\s*[!=]==?`, `\\bcase\\s+${v}`] : [])];
}

// a door as written, without a trailing slash ("src/sports/" is "src/sports")
const doorOf = (s) => (s.door ? String(s.door).replace(/\\/g, '/').replace(/\/+$/, '') : null);

/** The files that are the seam's own: its interface and its implementations. */
export const ownFiles = (seam) => [...(seam.interface ? [seam.interface] : []), ...(seam.implementations ?? [])];

/** Each seam as a ratchet (lib/ratchet.mjs): its asks, counted where it says, outside its own files and the tests. */
export function seamRatchets(seams = [], { within = ['**'], tests = null } = {}) {
  return seams.map((s) => ({ name: s.name, include: s.within ?? within, exclude: [...ownFiles(s), ...(doorOf(s) ? [`${doorOf(s)}/**`] : []), ...(tests ? [tests] : [])], patterns: asksOf(s) }))
    .filter((r) => r.patterns.length);
}

/** A layer rule per seam with a door (lib/boundaries.mjs): from outside the folder, only its index file and the interface. */
export function doorRules(seams = [], { tests = null } = {}) {
  return seams.filter(doorOf).map((s) => ({
    name: `door: ${s.name}`, from: '**', except: [`${doorOf(s)}/**`, ...ownFiles(s), ...(tests ? [tests] : [])], forbid: [`${doorOf(s)}/**`],
    allow: [`${doorOf(s)}/index.*`, ...(s.interface ? [s.interface] : [])],
  }));
}

/** The seams as anatomy's named flows ({ name: { files, values, flags } }), beside `anatomy.flows` (a seam wins on the same name). */
export function seamFlows(seams = [], flows = {}) {
  const out = { ...(flows ?? {}) };
  for (const s of seams) out[s.name] = { files: [...ownFiles(s), ...(doorOf(s) ? [`${doorOf(s)}/**`] : []), ...(s.files ?? [])], values: s.values ?? [], flags: s.flags ?? [] };
  return out;
}

/** The names two or more seams share (their counts would overwrite each other's): [name]. */
export const sharedNames = (seams = []) => [...new Set(seams.map((s) => s.name).filter((n, i, all) => all.indexOf(n) !== i))];

/** The seam counts against the baseline: [{ name, now, was, way: 'up' | 'down' | 'same' | 'new' }]. */
export function seamTrend(counts, baseline = {}) {
  return Object.entries(counts).map(([name, now]) => {
    const was = baseline?.[name];
    return { name, now, was: was ?? null, way: was == null ? 'new' : now > was ? 'up' : now < was ? 'down' : 'same' };
  });
}

/**
 * Seams to propose from the kinds anatomy found (lib/anatomy.mjs codeKinds: one entry per value asked about in three or more
 * shared steps), one per field not yet a seam's: [{ name, values, steps, entry }], most shared steps first. `entry` is what goes
 * in the config once the owner says yes (the interface and implementations are the agent's to fill in with them). A field of one
 * or two letters (`m`, `a`: a short local name) or with more than `most` values (a list of words, not a set of kinds) is left out.
 */
export function proposeSeams(kinds, seams = [], { most = 12 } = {}) {
  const known = new Set(seams.flatMap((s) => s.values ?? []));
  const named = new Map(seams.map((s) => [s.name, s]));
  const byField = new Map();
  for (const k of kinds) {
    if (!k.field || k.values.every((v) => known.has(v))) continue;
    const p = byField.get(k.field) ?? { name: k.field, values: [], steps: new Set() };
    p.values.push(...k.values.filter((v) => !p.values.includes(v)));
    for (const c of k.checks) if (c.shared) p.steps.add(c.file);
    byField.set(k.field, p);
  }
  // a field a seam is named for already: its new values go in that seam (`adds`), never in a second seam of the same name
  return [...byField.values()].filter((p) => p.name.length >= 3 && p.values.length <= most).map((p) => {
    const had = named.get(p.name);
    return { name: p.name, values: p.values, steps: p.steps.size, adds: Boolean(had),
      entry: had ? { ...had, values: [...(had.values ?? []), ...p.values] } : { name: p.name, interface: null, implementations: [], values: p.values } };
  })
    .sort((a, b) => b.steps - a.steps);
}

/** The work per shipped card (lib/shipped.mjs records, newest last): the median of the source files each of the last `last` touched, and the new files a card where recorded. */
export function workPerCard(records, isSource, { last = 10 } = {}) {
  const recent = records.slice(-last);
  if (!recent.length) return null;
  const touched = recent.map((r) => r.files.filter(isSource).length).sort((a, b) => a - b);
  const mid = touched.length >> 1;
  const median = touched.length % 2 ? touched[mid] : (touched[mid - 1] + touched[mid]) / 2;
  const counted = recent.filter((r) => Array.isArray(r.added));
  const added = counted.length ? counted.reduce((t, r) => t + r.added.filter(isSource).length, 0) / counted.length : null;
  return { cards: recent.length, median, added, addedOf: counted.length };
}
