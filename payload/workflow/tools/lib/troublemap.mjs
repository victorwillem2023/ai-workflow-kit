// The trouble spots (npm run picture -- --trouble, shown by npm run board -- --show when a card lands on a part the records
// flag: its "code:" or "step back:" line, lib/cardcode.mjs and lib/hotspots.mjs), as a figure in text for the chat: the flagged
// parts beside the quiet ones; for each, the files there that keep coming back as bars and the last ships there as a list (the
// shipped records, lib/shipped.mjs). Pure: data in, lines out.
import { comingBack } from './shipped.mjs';
import { partName, partOf } from './picture.mjs';
import { WIDTH, bars, table, wrap } from './textfigure.mjs';

// the app's own code in a record: no docs, no tests (as lib/shipped.mjs counts it)
const SOURCE = (f) => !/\.md$/i.test(f) && !/^docs\//.test(f) && !/(^|\/)(tests?|__tests__)\/|\.(test|spec)\.\w+$/.test(f);
const bare = (a) => String(a).replace(/^area:\s*/i, '').toLowerCase();
const tag = (r) => (r.cards?.length ? r.cards.map((c) => '#' + c).join('+') : r.topic);

/**
 * The flagged parts, each with what keeps coming back there: [{ part, files: [{ file, ships, back }], of, ships: [{ at, tag, subject }] }].
 * files: the files the lines name; areas: the areas they name (an area's parts: where its last shipped cards changed code).
 */
export function troubleParts({ records = [], files = [], areas = [], last = 50, most = 5, recent = 4 } = {}) {
  const parts = new Set(files.map(partOf));
  for (const a of areas) {
    const count = new Map();
    for (const r of records.filter((x) => (x.areas ?? []).some((y) => bare(y) === bare(a))).slice(-8)) for (const p of new Set(r.files.filter(SOURCE).map(partOf))) count.set(p, (count.get(p) ?? 0) + 1);
    for (const [p] of [...count].sort((x, y) => y[1] - x[1]).slice(0, 2)) parts.add(p);
  }
  const tail = records.slice(-last);
  // every file's repairs right after a feature, not only the ones over the flag's bar
  const back = new Map(comingBack(records, { last, twice: 1, often: 1 }).files.map((f) => [f.file, f.back]));
  return [...parts].map((part) => {
    const ships = new Map();
    for (const r of tail) for (const f of new Set(r.files)) if (SOURCE(f) && partOf(f) === part) ships.set(f, (ships.get(f) ?? 0) + 1);
    const top = [...ships].map(([file, n]) => ({ file, ships: n, back: back.get(file) ?? 0 })).filter((f) => f.ships >= 2 || f.back)
      .sort((a, b) => b.back - a.back || b.ships - a.ships || a.file.localeCompare(b.file)).slice(0, most);
    const there = tail.filter((r) => r.files.some((f) => SOURCE(f) && partOf(f) === part)).slice(-recent).reverse()
      .map((r) => ({ at: String(r.at ?? '').slice(0, 10), tag: tag(r), subject: r.subject ?? '' }));
    return { part, files: top, of: tail.length, ships: there };
  });
}

const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** The figure: the card; the flagged parts and how many of the others are quiet; for each flagged part, its files that keep
 * coming back as bars (by their plain titles: titles, file -> words) and its last changes, a repair marked; and why the board
 * flagged it. all: every part of the app. Lines, for a code block. */
export function troubleText({ card = null, why = [], parts = [], names = {}, titles = {}, all = [] }) {
  const name = (p) => partName(p, names), title = (f) => cap(titles[f] || f.slice(f.lastIndexOf('/') + 1).replace(/(?<=.)\.\w+$/, ''));
  const flagged = new Set(parts.map((p) => p.part)), quiet = [...new Set(all)].filter((p) => !flagged.has(p)).length;
  const out = [...wrap((card ? '#' + card.number + ' ' + card.title + ': ' : '') + (parts.length === 1 ? 'this card lands where the code keeps changing' : 'this card lands on ' + parts.length + ' parts where the code keeps changing'), WIDTH),
    '(read from the records of what shipped' + (quiet ? '; the other ' + (quiet === 1 ? 'part of the app is' : quiet + ' parts of the app are') + ' quiet' : '') + ')'];
  for (const p of parts) {
    out.push('', name(p.part) + ': files that keep coming back, of the last ' + p.of + ' changes');
    out.push(...(p.files.length ? bars(p.files.map((f) => ({ label: title(f.file), value: f.ships, say: f.ships + (f.ships === 1 ? ' change' : ' changes'), note: f.back ? f.back + (f.back === 1 ? ' repair' : ' repairs') + ' right after' : '' })), { width: 24 }) : ['No file stands out: the changes spread over the part.']).map((l) => '  ' + l));
    if (p.ships.length) out.push('  The last changes there', ...table(p.ships.map((s) => [s.at, s.subject || s.tag, /\b(fix(es|ed)?|repairs?|repaired|bugs?)\b/i.test(s.subject) ? 'a repair' : '']), { most: [10, WIDTH - 28] }).map((l) => '  ' + l));
  }
  if (why.length) out.push('', 'Why the board flagged it', ...why.flatMap((l) => wrap(l, WIDTH - 2).map((x, i) => (i ? '  ' : '- ') + x)));
  return out;
}
