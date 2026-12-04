// The brief past its cards (workflow/specs/<topic>.brief.txt): what the agent that built the change writes for the owner in
// plain words, and the code keeps honest. A step's sentence names the code's numbered steps it says, so whether it is new,
// changed or as before comes from the code, never from the writer; a changed step no sentence names is shown in the code's
// own words. Each section starts with its line, after the cards, and shows only when written:
//   Rule: Who plans which route            a decision: its outcomes, the cases under each
//   Says: One kind of request moved.
//   Side: Our own router | a bike ride (new here), a route on foot      "(moved)": crossed out where it was
//   Strip: How the map gets ready early    settings in plain units, in the order they act; [values] lit
//   Box: It stays the same for [0.6 seconds] | so a half-typed place loads nothing
//   Path: You ask for a route > Our router picks bike or foot = own.ts > ...   "= file": a changed file, marked from it
//   Step: own.ts                           a changed file (path, or a name only one has); several files that do one
//                                          job: Step: graph.rs, grow.rs (one page, its numbers from the first)
//   Title: Our router picks bike or foot
//   About: <what it is for, what changed in it, a sentence or two>
//   1-2: Pick the profile: bike for a ride, foot for anything else | Before, it was always the foot profile.
//   3: ...                                 the numbers: `npm run picture -- <topic> --built --steps`
//   new: / changed: / same: <sentence>     only where the code gives no steps to name (another language, or a change
//                                          outside any function): the writer's own mark, unchecked
//   Outside: ownProfile | <words>          another changed function (--steps names them)
//   Closer: <title>, then Pick: A ride = Bike profile (version 4) | Else = Foot profile, Match: a, b (changed), c,
//   Note:, Before:, Now:                   a closer look at one change
// No names from the code in the words; titles become the file's name on the whole page.

const HEAD = /^\s*(rule|strip|path|step)\s*:\s*(.*?)\s*$/i;
const KEY = /^\s*(says|side|box|title|about|outside|closer|pick|match|note|before|now)\s*:\s*(.*?)\s*$/i;
const ROW = /^\s*(\d+(?:\s*-\s*\d+)?(?:\s*,\s*\d+(?:\s*-\s*\d+)?)*|new|changed|same)\s*:\s*(.*?)\s*$/i;

/** Where the brief's sections start: the cards and the headline are the lines before it. */
export const sectionsAt = (text) => { const m = /^\s*(rule|strip|path|step)\s*:/im.exec(String(text ?? '')); return m ? m.index : -1; };

const said = (t) => { const [now, before] = t.split(/\s+\|\s+/); return { t: now.trim(), before: (before ?? '').trim() }; };
// "2-4, 7" -> [2, 3, 4, 7]; null for a range that runs backwards or names step 0
const refsOf = (s) => { const out = []; for (const p of s.split(',')) { const [a, b = a] = p.split('-').map((x) => Number(x.trim())); if (!(a >= 1) || !(b >= a)) return null; for (let n = a; n <= b; n++) out.push(n); } return out; };

/**
 * The sections, as written: { rules: [{ title, says, sides: [{ name, cases: [{ t, mark: 'new' | 'moved' | null }] }] }],
 * strips: [{ title, says, boxes: [{ head, sub }] }], path: [{ t, file }] | null, steps: [{ file, title, about, rows: [{ refs |
 * mark, t, before }], outside: [{ key, t }], closer: [{ title, pick: [{ when, then, sub }], match: [{ t, changed }], note, before, now }] }] }.
 */
export function briefSections(text) {
  const out = { rules: [], strips: [], path: null, steps: [], late: 0 };
  const t = String(text ?? ''), at = sectionsAt(t);
  if (at < 0) return out;
  let cur = null, closer = null;
  for (const l of t.slice(at).split(/\r?\n/)) {
    const h = HEAD.exec(l);
    if (h) {
      const k = h[1].toLowerCase(); closer = null;
      if (k === 'rule') out.rules.push(cur = { kind: k, title: h[2], says: '', sides: [] });
      else if (k === 'strip') out.strips.push(cur = { kind: k, title: h[2], says: '', boxes: [] });
      else if (k === 'step') out.steps.push(cur = { kind: k, file: h[2], title: '', about: '', rows: [], outside: [], closer: [] });
      else { cur = null; out.path = h[2].split(/\s+>\s+/).map((s) => { const [w, f] = s.split(/\s+=\s+/); return { t: w.trim(), file: (f ?? '').trim() || null }; }).filter((s) => s.t); }
      continue;
    }
    // a card's line after the sections is not read: counted, so the hand-over says so
    if (/^\s*(headline|card|name)\s*:/i.test(l)) { out.late++; continue; }
    if (!cur) continue;
    // a row after a closer card ends the card: the rows are the step's, wherever they stand
    const r = cur.kind === 'step' ? ROW.exec(l) : null;
    if (r) { closer = null; const m = r[1].toLowerCase(); cur.rows.push({ ...(/^\d/.test(m) ? { refs: refsOf(m) ?? [] , bad: !refsOf(m) } : { mark: m }), ...said(r[2]) }); continue; }
    const m = KEY.exec(l);
    if (!m || !m[2]) continue;
    const k = m[1].toLowerCase(), v = m[2];
    if (k === 'says' && cur.kind !== 'step') cur.says = v;
    else if (k === 'side' && cur.kind === 'rule') { const [name, cases] = v.split(/\s+\|\s+/); cur.sides.push({ name: name.trim(), cases: (cases ?? '').split(',').map((c) => c.trim()).filter(Boolean).map((c) => ({ t: c.replace(/\s*\((new here|moved)\)$/i, ''), mark: /\(new here\)$/i.test(c) ? 'new' : /\(moved\)$/i.test(c) ? 'moved' : null })) }); }
    else if (k === 'box' && cur.kind === 'strip') { const [head, sub] = v.split(/\s+\|\s+/); cur.boxes.push({ head: head.trim(), sub: (sub ?? '').trim() }); }
    else if (cur.kind !== 'step') continue;
    else if (k === 'closer') cur.closer.push(closer = { title: v, pick: [], match: [], note: '', before: '', now: '' });
    else if (closer && k === 'pick') closer.pick = v.split(/\s+\|\s+/).map((p) => { const [when, then] = p.split(/\s+=\s+/); const sub = /\(([^)]*)\)\s*$/.exec(then ?? '')?.[1] ?? ''; return { when: when.trim(), then: (then ?? '').replace(/\s*\([^)]*\)\s*$/, '').trim(), sub }; });
    else if (closer && k === 'match') closer.match = v.split(',').map((c) => c.trim()).filter(Boolean).map((c) => ({ t: c.replace(/\s*\(changed\)$/i, ''), changed: /\(changed\)$/i.test(c) }));
    else if (closer && (k === 'note' || k === 'before' || k === 'now')) closer[k] = v;
    else if (k === 'title' || k === 'about') cur[k] = v;
    else if (k === 'outside') { const [key, words] = v.split(/\s+\|\s+/); if (words) cur.outside.push({ key: key.trim(), t: words.trim() }); }
  }
  return out;
}

/** The written text of the sections, for the check for code names (keys and file names left out: they are never shown). */
export const sectionWords = (s) => [
  ...s.rules.flatMap((r) => [r.title, r.says, ...r.sides.flatMap((x) => [x.name, ...x.cases.map((c) => c.t)])]),
  ...s.strips.flatMap((r) => [r.title, r.says, ...r.boxes.flatMap((b) => [b.head, b.sub])]),
  ...(s.path ?? []).map((p) => p.t),
  ...s.steps.flatMap((x) => [x.title, x.about, ...x.rows.flatMap((r) => [r.t, r.before]), ...x.outside.map((o) => o.t), ...x.closer.flatMap((c) => [c.title, c.note, c.before, c.now, ...c.pick.flatMap((p) => [p.when, p.then, p.sub]), ...c.match.map((m) => m.t)])]),
].filter(Boolean).join('\n');

/** The one changed file a written name means: the path itself, or the only one ending in /name. */
export function fileNamed(name, paths) {
  if (!name) return null;
  if (paths.includes(name)) return name;
  const hits = paths.filter((p) => p.endsWith('/' + name));
  return hits.length === 1 ? hits[0] : null;
}

/**
 * A written step against what the code says: each row's mark from the code steps it names (all new: new; any not as before:
 * changed; else as before), or as the writer marked it when the code cannot be read; the changed steps no row names, in the
 * code's words; and the other changed functions, each with the writer's words when given. { title, about, rows: [{ t, before,
 * st, by: 'code' | 'agent' | 'none' }], unsaid: [{ n, t, st }], outside: [{ t, st, by }], closer, problems: [text] }.
 */
export function stepWords(w, file) {
  const o = file?.order ?? null, problems = [];
  const all = o?.steps ?? [];
  const covered = new Set();
  const rows = w.rows.map((r) => {
    // the writer's own mark only where the code has no order to name; where it has, the marks are the code's
    if (!r.refs && !o) return { t: r.t, before: r.before, st: r.mark, by: 'agent' };
    if (!r.refs) { problems.push('"' + r.t + '" is marked ' + r.mark + ' by hand, but the code is read here: name its steps (--steps)'); return { t: r.t, before: r.before, st: null, by: 'none' }; }
    if (r.bad || !r.refs.length) { problems.push('"' + r.t + '" names no steps it can read: write them as 3, or 2-4'); return { t: r.t, before: r.before, st: null, by: 'none' }; }
    const hit = r.refs.filter((n) => n >= 1 && n <= all.length);
    if (!o || hit.length < r.refs.length) { problems.push('"' + r.t + '" names step ' + r.refs.join(',') + (o ? ', which the code does not have (' + all.length + ' steps)' : file && !file.unread ? ', but no function in its order changed (--steps): mark it new, changed or same' : ', but the code is not read here: mark it new, changed or same')); return { t: r.t, before: r.before, st: null, by: 'none' }; }
    for (const n of hit) covered.add(n);
    const sts = hit.map((n) => all[n - 1].st);
    return { t: r.t, before: r.before, st: o.st === 'new' || sts.every((s) => s === 'new') ? 'new' : sts.some((s) => s !== 'same') ? 'changed' : 'same', by: 'code' };
  });
  // a step that changed and no sentence says: shown as the code says it, so nothing is hidden by leaving it out
  const unsaid = o ? all.map((s, i) => ({ n: i + 1, t: s.t, st: o.st === 'new' ? 'new' : s.st })).filter((s) => s.st !== 'same' && !covered.has(s.n)) : [];
  if (unsaid.length) problems.push('steps ' + unsaid.map((s) => s.n).join(', ') + ' changed and no sentence names them');
  const fns = (file?.fns ?? []).filter((f) => f.key !== o?.key && f.st !== 'moved');
  const outside = fns.map((f) => { const x = w.outside.find((y) => y.key === f.key); return { t: x?.t ?? f.title, st: f.st, by: x ? 'agent' : 'code' }; });
  for (const x of w.outside) if (!fns.some((f) => f.key === x.key)) problems.push('"' + x.t + '": no changed function ' + x.key + ' outside the order');
  return { title: w.title, about: w.about, quiet: !!o?.quiet, rows, unsaid, gone: o?.gone ?? [], outside, closer: w.closer, problems };
}
