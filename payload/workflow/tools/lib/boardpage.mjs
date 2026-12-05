// The board as a picture (npm run board -- --next and --together open it; lib/showpage.mjs): the cards as boxes in columns,
// each column counted first: in progress, start now (each session the free room takes, lib/today.mjs, its command in a hover), waiting (for a card it needs, or
// for running work on the same part) and later, best first; an arrow for each "waits for" (lib/cardgraph.mjs), the picked goal's
// cards marked, each box with its number, title, size and type, why it waits in plain words, and a link to its card. Pure:
// data in, HTML out.
import { BRIEF_CSS, esc, json, shell } from './changepage.mjs';
import { cardGraph } from './cardgraph.mjs';
import { afterWords } from './today.mjs';

const effortOf = (c) => /^effort:\s*(\w+)/i.exec(c.labels.find((l) => /^effort:/i.test(l)) ?? '')?.[1] ?? null;

/**
 * The page's columns and arrows: { columns: [{ title, sub, groups: [{ title, command, cards: [n] }] }], cards: { n: card }, links: [{ from, to }] },
 * or null when nothing is in progress and nothing can start. ranked: the cards to start, best first (kept to the goal);
 * all: every card; plan: today() of lib/today.mjs; goal: the picked goal's card numbers; types: the board's type labels.
 */
export function boardColumns({ ranked = [], all = ranked, plan = null, startable = ['Backlog', 'Ready'], unsorted = 'to sort', goal = [], types = [], repo = '', later = 12 } = {}) {
  const byNo = new Map(all.map((c) => [c.number, c]));
  const doing = all.filter((c) => c.state === 'open' && c.column === 'In progress');
  const sessions = plan?.sessions ?? [];
  const started = new Set(sessions.flat());
  const { waitsFor } = cardGraph(all);
  const open = (n) => byNo.get(n)?.state === 'open';
  // what waits: running work on the same part, a card picked today it needs, or an open card it depends on (a card still to
  // start, let in by the owner, of the goal when one is picked)
  const ready = (n) => { const c = byNo.get(n); return open(n) && startable.includes(c.column) && !c.labels.includes(unsorted); };
  const held = new Set((plan?.after ?? []).map((a) => a.card));
  // a reason in plain words for the page; the line the commands print (afterWords) kept for a hover
  const by = (b) => (typeof b === 'number' ? '#' + b : 'the session ' + b);
  const plain = (a) => (a.needs ? 'Needs ' + by(a.by) + ' first' : 'After ' + by(a.by) + (a.running ? ' (in progress)' : '') + ': both change the same part of the app');
  const waits = new Map((plan?.after ?? []).filter((a) => ready(a.card)).map((a) => [a.card, { why: plain(a), full: afterWords(a) }]));
  for (const [n, deps] of waitsFor) {
    const on = deps.filter(open);
    if (on.length && !waits.has(n) && ready(n) && (!goal.length || goal.includes(n))) waits.set(n, { why: 'Needs ' + on.map((d) => '#' + d).join(', ').replace(/, (#\d+)$/, ' and $1') + ' first', full: '#' + n + ' needs ' + on.map((d) => '#' + d).join(', ') + ' first' });
  }
  const after = ranked.filter((c) => !started.has(c.number) && !waits.has(c.number) && !held.has(c.number)), rest = after.slice(0, later);
  // a long wait list: the first ones, and how many more
  const waiting = [...waits.keys()].slice(0, later);
  if (!doing.length && !sessions.length && !waits.size && !rest.length) return null;
  const columns = [
    // the places count a session started with no card too, so the count says what the boxes may not
    { title: 'In progress', sub: plan ? plan.count + ' of ' + plan.limit + ' places taken' + (plan.count > doing.length ? ' (a session with no card takes one)' : '') : doing.length ? '' : 'nothing', groups: doing.length ? [{ cards: doing.map((c) => c.number) }] : [] },
    { title: 'Start now', sub: sessions.length ? (sessions.length > 1 ? sessions.length + ' sessions side by side' : 'one session') : plan && !plan.free ? 'no room: finish or try what is built first' : 'nothing can start beside the work running',
      groups: sessions.map((s, i) => ({ title: sessions.length > 1 ? 'Session ' + (i + 1) : 'One session', command: '/work ' + s.join(' '), cards: s })) },
    { title: 'Waits', n: waits.size, sub: !waits.size ? 'nothing' : 'for a card it needs, or for work on the same part' + (waits.size > waiting.length ? ' (' + waiting.length + ' of ' + waits.size + ' shown)' : ''), groups: waits.size ? [{ cards: waiting }] : [] },
    { title: 'Later', n: after.length, sub: rest.length ? 'best first' + (after.length > rest.length ? ' (' + rest.length + ' of ' + after.length + ' shown)' : '') : 'nothing', groups: rest.length ? [{ cards: rest.map((c) => c.number) }] : [] },
  ];
  const shown = new Set(columns.flatMap((c) => c.groups.flatMap((g) => g.cards)));
  const mark = new Set(goal);
  const cards = {};
  for (const n of shown) {
    const c = byNo.get(n);
    cards[n] = { number: n, title: c.title, size: effortOf(c), type: c.labels.find((l) => types.includes(l)) ?? null, goal: mark.has(n), why: waits.get(n)?.why ?? null, full: waits.get(n)?.full ?? null,
      url: repo ? 'https://github.com/' + repo + '/issues/' + n : null };
  }
  const links = [];
  for (const [n, deps] of waitsFor) if (shown.has(n)) for (const d of deps) if (shown.has(d)) links.push({ from: n, to: d });
  return { columns, cards, links };
}

// on top of the change page's look (BRIEF_CSS): four columns, a session's cards in a blue frame, an arrow for each "waits for"
const CSS = '.cols{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:24px;align-items:start;position:relative;z-index:1}#wrap{position:relative}' +
  'main.brief .col h2{margin:0 0 2px}.col .sub{font-size:12.5px;color:var(--muted);margin:0 0 12px;min-height:18px}' +
  '.group{border:1.5px solid var(--pick);border-radius:12px;padding:10px;margin-bottom:14px;background:#7aa2ff0d}.group h3{margin:0 0 8px;font-size:11.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);display:flex;justify-content:space-between;align-items:center;gap:8px}' +
  '.group h3 code,.box code{font-size:12.5px;text-transform:none;letter-spacing:0;color:var(--pick);border:1px solid var(--pick);border-radius:999px;padding:1px 9px}' +
  'main.brief a.card{display:block;text-decoration:none;color:var(--text);background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin-bottom:10px}a.card:hover{border-color:var(--pick)}' +
  'a.card.goal{border-left:4px solid var(--add)}.card .no{color:var(--muted);margin-right:5px}.card .t{font-weight:600;font-size:14px;line-height:1.35}.card .tags{display:flex;gap:5px;margin-top:7px}.card .tags span{border:1px solid var(--line);border-radius:999px;padding:0 8px;font-size:11.5px;color:var(--muted)}' +
  '.card .why{font-size:12px;color:var(--chg);margin-top:6px}.box.go{border-color:var(--pick)}.box.go .word{color:var(--pick)}.offers{margin:8px 0 0;padding-left:20px}.offers li{margin:3px 0}.offers.quiet{color:var(--muted);font-size:13px}' +
  '@media(max-width:900px){.cols{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:560px){.cols{grid-template-columns:1fr}#wires{display:none}}#wires{position:absolute;left:0;top:0;pointer-events:none;z-index:0;overflow:visible}#wires path{fill:none;stroke:var(--chg);stroke-width:1.6;stroke-dasharray:5 4}';

/** The board page: data from boardColumns, with the goal's name, today's command, the offers of what goes together and, quieter, the other lines. */
export function boardPageHtml({ columns, cards, links, goal = null, start = null, offers = [], notes = [] }) {
  const box = (n) => {
    const c = cards[n];
    if (!c) return '';
    const tags = [c.size, c.type].filter(Boolean);
    return '<a class="card' + (c.goal ? ' goal' : '') + '" id="c' + n + '"' + (c.url ? ' href="' + esc(c.url) + '" target="_blank" rel="noopener"' : '') + '><span class="no">#' + n + '</span><span class="t">' + esc(c.title) + '</span>' +
      (tags.length ? '<div class="tags">' + tags.map((t) => '<span>' + esc(t) + '</span>').join('') + '</div>' : '') + (c.why ? '<div class="why"' + (c.full ? ' title="' + esc(c.full) + '"' : '') + '>' + esc(c.why) + '</div>' : '') + '</a>';
  };
  const group = (g) => (g.command ? '<div class="group" title="' + esc(g.command) + '"><h3><span>' + esc(g.title) + '</span></h3>' + g.cards.map(box).join('') + '</div>' : g.cards.map(box).join(''));
  // the page's top, as the change page's: what to do now in one sentence, then the sessions and what goes together
  const list = (ns) => ns.map((n) => '#' + n).join(ns.length > 2 ? ', ' : ' and ').replace(/, (#\d+)$/, ' and $1');
  const now = columns[1].groups, doing = columns[0].groups.flatMap((g) => g.cards).length;
  const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six'], cap = (s) => s[0].toUpperCase() + s.slice(1);
  const headline = !now.length ? 'Nothing can start now' + (doing ? ': ' + list(columns[0].groups.flatMap((g) => g.cards)) + (doing === 1 ? ' is' : ' are') + ' in progress.' : '.')
    : now.length === 1 ? 'Start ' + list(now[0].cards) + (now[0].cards.length > 1 ? ' now, in one session.' : ' now.')
    : cap(NUM[now.length] ?? String(now.length)) + ' sessions can start now, side by side.';
  const body = '<main class="brief">' + (goal ? '<div class="eyebrow">Goal: ' + esc(goal) + ' (its cards have a green edge)</div>' : '') + '<h1>' + esc(headline) + '</h1>' +
    (start || offers.length || notes.length ? '<div class="box go" style="margin-top:20px">' + (start ? '<div class="word">Start now</div><div class="say"><code>' + esc(start) + '</code></div>' : '') +
      (offers.length ? '<ul class="offers">' + offers.map((o) => '<li>' + esc(o) + '</li>').join('') + '</ul>' : '') +
      (notes.length ? '<ul class="offers quiet">' + notes.map((o) => '<li>' + esc(o) + '</li>').join('') + '</ul>' : '') + '</div>' : '') +
    '<div id="wrap" style="margin-top:26px"><svg id="wires"></svg><div class="cols">' + columns.map((col) => '<section class="col"><h2><b class="n">' + (col.n ?? col.groups.flatMap((g) => g.cards).length) + '</b>' + esc(col.title) + '</h2><div class="sub">' + esc(col.sub) + '</div>' + col.groups.map(group).join('') + '</section>').join('') + '</div></div>' +
    '</main>' +
    '<script type="application/json" id="data">' + json(links) + '</script>';
  return shell('Board', BRIEF_CSS + CSS + '.col h2 .n{display:block;font-size:28px;line-height:1.1;color:var(--text);letter-spacing:0;margin-bottom:2px}', body, '(' + wires.toString() + ')(JSON.parse(document.getElementById("data").textContent));');
}

/* In the browser: an arrow from each waiting card to the card it waits for, drawn again when the window changes size. */
function wires(links) {
  const NS = 'http://www.w3.org/2000/svg', wrap = document.getElementById('wrap'), svg = document.getElementById('wires');
  const mk = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  function draw() {
    const cols = wrap.querySelector('.cols');
    // as big as the columns: a loop drawn past the edge is painted, and never makes the page scroll sideways
    svg.setAttribute('width', String(cols.scrollWidth)); svg.setAttribute('height', String(cols.scrollHeight));
    svg.replaceChildren();
    const m = mk('marker', { id: 'h', viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse' });
    m.append(mk('path', { d: 'M0,0 L10,5 L0,10 z', style: 'fill:var(--chg)' }));
    const defs = mk('defs', {}); defs.append(m); svg.append(defs);
    const w = wrap.getBoundingClientRect();
    const at = (el) => { const r = el.getBoundingClientRect(); return { l: r.left - w.left + wrap.scrollLeft, r: r.right - w.left + wrap.scrollLeft, y: r.top - w.top + wrap.scrollTop + r.height / 2 }; };
    for (const l of links) {
      const a = document.getElementById('c' + l.from), b = document.getElementById('c' + l.to);
      if (!a || !b) continue;
      const p = at(a), q = at(b);
      let d;
      // the same column: a loop out to the right; else from the side that faces the other card
      if (Math.abs(p.l - q.l) < 5) { const x = p.r + 24; d = 'M' + p.r + ',' + p.y + ' C' + x + ',' + p.y + ' ' + x + ',' + q.y + ' ' + q.r + ',' + q.y; }
      else if (q.l < p.l) { const x = (p.l + q.r) / 2; d = 'M' + p.l + ',' + p.y + ' C' + x + ',' + p.y + ' ' + x + ',' + q.y + ' ' + q.r + ',' + q.y; }
      else { const x = (p.r + q.l) / 2; d = 'M' + p.r + ',' + p.y + ' C' + x + ',' + p.y + ' ' + x + ',' + q.y + ' ' + q.l + ',' + q.y; }
      const path = mk('path', { d, 'marker-end': 'url(#h)' });
      const t = mk('title', {}); t.textContent = '#' + l.from + ' waits for #' + l.to; path.append(t);
      svg.append(path);
    }
  }
  window.addEventListener('resize', draw);
  draw();
}
