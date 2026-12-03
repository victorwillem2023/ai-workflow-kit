// The trouble-spot map (npm run picture -- --trouble, opened by npm run board -- --show when a card lands on a part the records
// flag: its "code:" or "step back:" line, lib/cardcode.mjs and lib/hotspots.mjs): the app's parts as the app picture draws them
// (lib/picture.mjs appPicture), the flagged ones red, and under each the files there that keep coming back, how often, and the
// subjects of the last ships there (the shipped records, lib/shipped.mjs). Pure: data in, HTML out.
import { esc, shell } from './changepage.mjs';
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
 * The app picture's Mermaid text with the flagged parts red and no links out (the page stands alone). ids: part -> box id; a
 * flagged part the picture has no box for (code it does not draw) gets a box of its own.
 */
export function troubleMermaid(mermaid, ids, parts, names = {}) {
  const extra = parts.filter((p) => !ids[p]).map((p, i) => ['t' + i, p]);
  const hot = [...parts.map((p) => ids[p]).filter(Boolean), ...extra.map(([id]) => id)];
  return [...String(mermaid).split('\n').filter((l) => !/^\s*click\s/.test(l)), ...extra.map(([id, p]) => '  ' + id + '["' + (partName(p, names) + '<br>' + p).replace(/"/g, '#quot;') + '"]'),
    // a see-through red: readable in the light and the dark look
    ...(hot.length ? ['  classDef hot stroke:#d33,stroke-width:4px,fill:#dd333340', '  class ' + hot.join(',') + ' hot'] : [])].join('\n');
}

const CSS = '.map{overflow:auto;padding:12px 20px}.map svg{max-width:100%;max-height:62vh;width:auto;height:auto}.parts{display:flex;flex-wrap:wrap;gap:16px;padding:0 20px 20px}' +
  '.part{flex:1 1 380px;border:2px solid var(--del);border-radius:10px;padding:10px 14px}.part h2{margin:0 0 6px;font-size:16px}.part h2 small{color:var(--muted);font-weight:400}' +
  '.part table{border-collapse:collapse;width:100%;font-size:13px}.part td{padding:2px 6px;border-top:1px solid var(--line)}.part td.n{text-align:right;white-space:nowrap;color:var(--muted)}' +
  '.part ul{margin:4px 0 0;padding-left:18px;font-size:13px}.part h3{font-size:12.5px;margin:10px 0 2px;color:var(--muted)}.why{margin:4px 0;font-size:13px}';

/** The page: the card, the lines that flagged it, the picture, and each flagged part's files and last ships. */
export function troublePageHtml({ card = null, why = [], mermaid = '', parts = [], names = {} }) {
  const svg = mermaid ? diagramSvg(mermaid) : null;
  const name = (p) => partName(p, names);
  const body = '<header><h1>Where this card lands</h1>' + (card ? '<div><b>#' + esc(card.number) + '</b> ' + esc(card.title) + (card.url ? ' <a href="' + esc(card.url) + '" target="_blank" rel="noopener">open the card</a>' : '') + '</div>' : '') +
    why.map((l) => '<div class="why">' + esc(l) + '</div>').join('') + '<div class="legend quiet"><span>red: where this card lands, a part the records flag</span><span>an arrow: that part needs the one it points to</span></div></header>' +
    (svg ? '<div class="map">' + svg + '</div>' : '') +
    '<div class="parts">' + parts.map((p) => '<section class="part"><h2>' + esc(name(p.part)) + ' <small>' + esc(p.part) + '</small></h2>' +
      '<h3>Files changed most there (of the last ' + esc(p.of) + ' ships)</h3>' +
      (p.files.length ? '<table>' + p.files.map((f) => '<tr><td>' + esc(f.file) + '</td><td class="n">' + esc(f.ships) + ' ships' + (f.back ? ', ' + esc(f.back) + ' repairs right after a feature' : '') + '</td></tr>').join('') + '</table>' : '<div class="quiet">no file stands out: the changes spread over the part</div>') +
      '<h3>The last ships there</h3>' + (p.ships.length ? '<ul>' + p.ships.map((s) => '<li>' + esc(s.at) + ' ' + esc(s.tag) + ': ' + esc(s.subject) + '</li>').join('') + '</ul>' : '<div class="quiet">none yet</div>') + '</section>').join('') + '</div>';
  return shell('Trouble spots', CSS, body);
}
