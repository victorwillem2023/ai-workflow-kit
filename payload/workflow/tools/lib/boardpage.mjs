// The board as a picture (npm run board -- --next and --together open it; lib/showpage.mjs): the cards as boxes in columns,
// in progress, start now (each session the free room takes, lib/today.mjs, with its command), waiting (for a card it needs, or
// for running work on the same part) and later, best first; an arrow for each "waits for" (lib/cardgraph.mjs), the picked goal's
// cards marked, each box with its number, title, size and type and a link to its card. Pure: data in, HTML out.
import { esc, json, shell } from './changepage.mjs';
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
  const waits = new Map((plan?.after ?? []).filter((a) => ready(a.card)).map((a) => [a.card, afterWords(a)]));
  for (const [n, deps] of waitsFor) {
    const on = deps.filter(open);
    if (on.length && !waits.has(n) && ready(n) && (!goal.length || goal.includes(n))) waits.set(n, '#' + n + ' needs ' + on.map((d) => '#' + d).join(', ') + ' first');
  }
  const rest = ranked.filter((c) => !started.has(c.number) && !waits.has(c.number) && !held.has(c.number)).slice(0, later);
  // a long wait list: the first ones, and how many more
  const waiting = [...waits.keys()].slice(0, later);
  if (!doing.length && !sessions.length && !waits.size && !rest.length) return null;
  const columns = [
    // the places count a session started with no card too, so the count says what the boxes may not
    { title: 'In progress', sub: plan ? plan.count + ' of ' + plan.limit + ' places taken' + (plan.count > doing.length ? ' (a session with no card takes one)' : '') : doing.length ? '' : 'nothing', groups: doing.length ? [{ cards: doing.map((c) => c.number) }] : [] },
    { title: 'Start now', sub: sessions.length ? (sessions.length > 1 ? sessions.length + ' sessions side by side' : 'one session') : plan && !plan.free ? 'no room: finish or try what is built first' : 'nothing can start beside the work running',
      groups: sessions.map((s, i) => ({ title: sessions.length > 1 ? 'Session ' + (i + 1) : 'One session', command: '/work ' + s.join(' '), cards: s })) },
    { title: 'Waits', sub: !waits.size ? 'nothing' : 'for a card it needs, or for work on the same part' + (waits.size > waiting.length ? ' (' + waiting.length + ' of ' + waits.size + ' shown)' : ''), groups: waits.size ? [{ cards: waiting }] : [] },
    { title: 'Later', sub: rest.length ? 'best first' : 'nothing', groups: rest.length ? [{ cards: rest.map((c) => c.number) }] : [] },
  ];
  const shown = new Set(columns.flatMap((c) => c.groups.flatMap((g) => g.cards)));
  const mark = new Set(goal);
  const cards = {};
  for (const n of shown) {
    const c = byNo.get(n);
    cards[n] = { number: n, title: c.title, size: effortOf(c), type: c.labels.find((l) => types.includes(l)) ?? null, goal: mark.has(n), why: waits.get(n) ?? null,
      url: repo ? 'https://github.com/' + repo + '/issues/' + n : null };
  }
  const links = [];
  for (const [n, deps] of waitsFor) if (shown.has(n)) for (const d of deps) if (shown.has(d)) links.push({ from: n, to: d });
  return { columns, cards, links };
}

const CSS = '.cols{display:flex;gap:44px;align-items:flex-start;padding:16px 20px;position:relative;z-index:1;width:max-content}#wrap{position:relative;overflow:auto}' +
  '.col{width:250px}.col h2{margin:0;font-size:15px}.col .sub{font-size:12px;color:var(--muted);margin:0 0 10px}' +
  '.group{border:1.5px solid var(--pick);border-radius:10px;padding:8px;margin-bottom:12px}.group h3{margin:0 0 6px;font-size:12.5px;display:flex;justify-content:space-between;gap:8px}.group h3 code{color:var(--pick)}' +
  'a.card{display:block;text-decoration:none;color:var(--text);background:var(--panel);border:1.5px solid var(--line);border-radius:8px;padding:6px 9px;margin-bottom:8px}a.card:hover{border-color:var(--pick)}' +
  'a.card.goal{border-left:5px solid var(--add)}.card .no{font-weight:700;color:var(--muted);margin-right:4px}.card .t{font-weight:600;font-size:13px}.card .tags{margin-top:3px;font-size:11.5px;color:var(--muted)}.card .tags span{border:1px solid var(--line);border-radius:4px;padding:0 5px;margin-right:4px}' +
  '.card .why{font-size:11.5px;color:var(--chg);margin-top:3px}.offers{margin:6px 0 0;padding-left:20px;font-size:13px}#wires{position:absolute;left:0;top:0;pointer-events:none;z-index:0}#wires path{fill:none;stroke:var(--chg);stroke-width:1.6;stroke-dasharray:5 4}';

/** The board page: data from boardColumns, with the goal's name, today's command, the offers of what goes together and, quieter, the other lines. */
export function boardPageHtml({ columns, cards, links, goal = null, start = null, offers = [], notes = [] }) {
  const box = (n) => {
    const c = cards[n];
    if (!c) return '';
    const tags = [c.size, c.type].filter(Boolean);
    return '<a class="card' + (c.goal ? ' goal' : '') + '" id="c' + n + '"' + (c.url ? ' href="' + esc(c.url) + '" target="_blank" rel="noopener"' : '') + '><span class="no">#' + n + '</span><span class="t">' + esc(c.title) + '</span>' +
      (tags.length ? '<div class="tags">' + tags.map((t) => '<span>' + esc(t) + '</span>').join('') + '</div>' : '') + (c.why ? '<div class="why">' + esc(c.why) + '</div>' : '') + '</a>';
  };
  const group = (g) => (g.command ? '<div class="group"><h3><span>' + esc(g.title) + '</span><code>' + esc(g.command) + '</code></h3>' + g.cards.map(box).join('') + '</div>' : g.cards.map(box).join(''));
  const body = '<header><h1>What to start</h1>' + (goal ? '<div><span class="verdict Fits">Goal</span>' + esc(goal) + ' <span class="quiet">(its cards have a green edge)</span></div>' : '') +
    (start ? '<div style="margin-top:6px"><b>Start now:</b> <code>' + esc(start) + '</code></div>' : '') +
    (offers.length ? '<ul class="offers">' + offers.map((o) => '<li>' + esc(o) + '</li>').join('') + '</ul>' : '') +
    (notes.length ? '<ul class="offers quiet">' + notes.map((o) => '<li>' + esc(o) + '</li>').join('') + '</ul>' : '') +
    '<div class="legend quiet"><span>dashed arrow: waits for</span><span>a box opens its card</span></div></header>' +
    '<div id="wrap"><svg id="wires"></svg><div class="cols">' + columns.map((col) => '<section class="col"><h2>' + esc(col.title) + '</h2><div class="sub">' + esc(col.sub) + '</div>' + col.groups.map(group).join('') + '</section>').join('') + '</div></div>' +
    '<script type="application/json" id="data">' + json(links) + '</script>';
  return shell('Board', CSS, body, '(' + wires.toString() + ')(JSON.parse(document.getElementById("data").textContent));');
}

/* In the browser: an arrow from each waiting card to the card it waits for, drawn again when the window changes size. */
function wires(links) {
  const NS = 'http://www.w3.org/2000/svg', wrap = document.getElementById('wrap'), svg = document.getElementById('wires');
  const mk = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  function draw() {
    const cols = wrap.querySelector('.cols');
    svg.setAttribute('width', String(cols.scrollWidth + 40)); svg.setAttribute('height', String(cols.scrollHeight + 40));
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
