// The trouble-spot map (npm run picture -- --trouble, opened by npm run board -- --show when a card lands on a part the records
// flag: its "code:" or "step back:" line, lib/cardcode.mjs and lib/hotspots.mjs), the app's parts
// in the change page's look: the flagged parts red beside the quiet ones; for each, the files there that keep coming back as bars
// and the last ships there as a timeline (the shipped records, lib/shipped.mjs); the app picture (lib/picture.mjs appPicture) folded.
// Pure: data in, HTML out.
import { BRIEF_CSS, CHANGE_CSS, esc, shell } from './changepage.mjs';
import { diagramSvg } from './diagram.mjs';
import { comingBack } from './shipped.mjs';
import { partName, partOf } from './picture.mjs';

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

/**
 * The app picture's Mermaid text with the flagged parts red. ids: part -> box id; a flagged part the picture has no box for
 * (code it does not draw) gets a box of its own.
 */
export function troubleMermaid(mermaid, ids, parts, names = {}) {
  const extra = parts.filter((p) => !ids[p]).map((p, i) => ['t' + i, p]);
  const hot = [...parts.map((p) => ids[p]).filter(Boolean), ...extra.map(([id]) => id)];
  return [String(mermaid), ...extra.map(([id, p]) => '  ' + id + '["' + (partName(p, names) + '<br>' + p).replace(/"/g, '#quot;') + '"]'),
    // a see-through red: readable in the light and the dark look
    ...(hot.length ? ['  classDef hot stroke:#d33,stroke-width:4px,fill:#dd333340', '  class ' + hot.join(',') + ' hot'] : [])].join('\n');
}

const CSS = '.part.bad{border-color:var(--bad);background:var(--badbg)}.part.bad small{color:var(--badT)}.spot{margin-top:6px}.spot .tile{min-width:0}' +
  '.bars.often .bar{grid-template-columns:minmax(90px,200px) minmax(40px,1fr) 180px}.bars.often .bar b{font-size:13px;font-weight:500;overflow-wrap:anywhere}.bars.often .bar em{font-style:normal;font-size:12px;color:var(--muted)}.bars.often .bar .track i{background:var(--bad)}' +
  'ol.when{list-style:none;margin:0;padding:0 0 0 14px;border-left:2px solid var(--line)}ol.when li{position:relative;padding:3px 0 7px}ol.when li::before{content:"";position:absolute;left:-20px;top:9px;width:10px;height:10px;border-radius:50%;background:var(--panel);border:2px solid var(--aff)}ol.when li.fix::before{border-color:var(--bad)}ol.when small{color:var(--muted);margin-right:8px}' +
  'details.more{margin-top:26px}details.more summary{cursor:pointer;color:var(--pick)}details.more .map svg{max-width:100%;height:auto}details.more ul{font-size:13px}' +
  '@media(max-width:600px){.bars.often .bar{grid-template-columns:minmax(0,1fr) minmax(30px,80px)}.bars.often .bar em{grid-column:1/-1}}';
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** The page, in the change page's look: the card; the app's parts with the flagged ones red; for each, its files that keep coming
 * back as bars (by their plain titles: titles, file -> words) and its last changes as a short timeline; the picture, the lines that
 * flagged it and the file names folded under it. all: every part of the app, to show the rest quiet. */
export function troublePageHtml({ card = null, why = [], mermaid = '', parts = [], names = {}, titles = {}, all = [] }) {
  const svg = mermaid ? diagramSvg(mermaid) : null;
  const name = (p) => partName(p, names), title = (f) => cap(titles[f] || f.slice(f.lastIndexOf('/') + 1).replace(/(?<=.)\.\w+$/, ''));
  const flagged = new Set(parts.map((p) => p.part)), rest = [...new Set(all)].filter((p) => !flagged.has(p));
  const room = Math.max(1, 7 - parts.length), quiet = rest.length <= room ? rest : rest.slice(0, room - 1), more = rest.length - quiet.length;
  let h = '<main class="brief"><div class="eyebrow">' + (card ? '#' + esc(card.number) + ' · ' + esc(card.title) + (card.url ? ' · <a href="' + esc(card.url) + '" target="_blank" rel="noopener">open the card</a>' : '') : 'A card') + '</div>' +
    '<h1>' + (parts.length === 1 ? 'This card lands where the code keeps changing' : 'This card lands on ' + parts.length + ' parts where the code keeps changing') + '</h1><p class="from">Read from the records of what shipped</p>' +
    '<h2>Where it lands<span class="legend2"><i style="background:var(--bad)"></i>a part that keeps changing</span></h2><div class="parts">' +
    parts.map((p) => { return '<div class="part bad"><b>' + esc(name(p.part)) + '</b><small>' + (p.files.length ? p.files.length + (p.files.length === 1 ? ' file comes' : ' files come') + ' back often' : 'changed often') + '</small></div>'; }).join('') +
    quiet.map((p) => '<div class="part"><b>' + esc(name(p)) + '</b><small>quiet</small></div>').join('') + (more ? '<div class="part"><b>' + more + ' more parts</b><small>quiet</small></div>' : '') + '</div>';
  for (const p of parts) {
    const top = Math.max(1, ...p.files.map((f) => f.ships));
    h += '<h2>' + esc(name(p.part)) + '</h2><div class="tiles spot">' +
      '<section class="tile wide"><h3>Files that keep coming back, of the last ' + esc(p.of) + ' changes</h3>' + (p.files.length ? '<div class="bars often">' + p.files.map((f) => '<div class="bar"><b>' + esc(title(f.file)) + '</b><span class="track"><i style="width:' + Math.max(4, Math.round((f.ships / top) * 100)) + '%"></i></span><em>' + esc(f.ships) + ' changes' + (f.back ? ', ' + esc(f.back) + (f.back === 1 ? ' repair' : ' repairs') + ' right after' : '') + '</em></div>').join('') + '</div>' : '<p class="quiet">No file stands out: the changes spread over the part.</p>') + '</section>' +
      '<section class="tile"><h3>The last changes there</h3>' + (p.ships.length ? '<ol class="when">' + p.ships.map((s) => '<li' + (/\b(fix(es|ed)?|repairs?|repaired|bugs?)\b/i.test(s.subject) ? ' class="fix"' : '') + '><small>' + esc(s.at) + '</small>' + esc(s.subject || s.tag) + '</li>').join('') + '</ol>' : '<p class="quiet">None yet.</p>') + '</section></div>';
  }
  if (svg) h += '<details class="more"><summary>The app\'s parts and the links between them</summary><div class="map">' + svg + '</div><p class="from">Red: where this card lands. An arrow: that part needs the one it points to.</p></details>';
  if (why.length || parts.some((p) => p.files.length)) h += '<details class="more"><summary>Why the board flagged it, and the file names</summary><ul>' + why.map((l) => '<li>' + esc(l) + '</li>').join('') +
    parts.flatMap((p) => p.files.map((f) => '<li>' + esc(title(f.file)) + ': ' + esc(f.file) + '</li>')).join('') + '</ul></details>';
  return shell('Where this card lands', BRIEF_CSS + CHANGE_CSS + CSS, h + '</main>');
}
