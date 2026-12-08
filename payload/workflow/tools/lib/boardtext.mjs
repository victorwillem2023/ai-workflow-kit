// The board as a figure in text for the chat (npm run board -- --next and --together print it): the cards in lanes, one under
// the other, each counted first: in progress, start now (each session the free room takes, lib/today.mjs, with its command),
// waits (for a card it needs, or for running work on the same part) and later, best first; each card with its number, title,
// size and type, the picked goal's cards marked, and why a card waits in plain words. Pure: data in, lines out.
import { cardGraph } from './cardgraph.mjs';
import { afterWords } from './today.mjs';
import { WIDTH, frame, table, wrap } from './textfigure.mjs';

const effortOf = (c) => /^effort:\s*(\w+)/i.exec(c.labels.find((l) => /^effort:/i.test(l)) ?? '')?.[1] ?? null;

/**
 * The figure's lanes and what waits for what: { columns: [{ title, sub, groups: [{ title, command, cards: [n] }] }], cards: { n: card }, links: [{ from, to }] },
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
  // a reason in plain words for the figure; the line the commands print (afterWords) kept beside it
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

/** The figure: data from boardColumns, with the goal's name and the offers of what goes together. What to do now in one
 * sentence, then a lane each (the one to act on in a heavy frame), a session's cards under its command. Lines, for a code block. */
export function boardText({ columns, cards, goal = null, offers = [] }) {
  const list = (ns) => ns.map((n) => '#' + n).join(ns.length > 2 ? ', ' : ' and ').replace(/, (#\d+)$/, ' and $1');
  const now = columns[1].groups, doing = columns[0].groups.flatMap((g) => g.cards);
  const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six'], cap = (s) => s[0].toUpperCase() + s.slice(1);
  const headline = !now.length ? 'Nothing can start now' + (doing.length ? ': ' + list(doing) + (doing.length === 1 ? ' is' : ' are') + ' in progress.' : '.')
    : now.length === 1 ? 'Start ' + list(now[0].cards) + (now[0].cards.length > 1 ? ' now, in one session.' : ' now.')
    : cap(NUM[now.length] ?? String(now.length)) + ' sessions can start now, side by side.';
  // every card's row in columns of one width over all the lanes; why a card waits on a line of its own under it
  const shown = columns.flatMap((col) => col.groups.flatMap((g) => g.cards)).filter((n) => cards[n]);
  const cells = table(shown.map((n) => { const c = cards[n]; return ['#' + n, c.title, c.size ?? '', c.type ?? '', c.goal ? 'goal' : '']; }), { most: [6, 58, 7, 12, 4] });
  const row = (n) => (cards[n] ? [cells[shown.indexOf(n)], ...(cards[n].why ? ['      ' + cards[n].why] : [])] : []);
  const out = wrap(headline + (goal ? ' Goal: ' + goal + '.' : ''), WIDTH);
  for (const [i, col] of columns.entries()) {
    const n = col.n ?? col.groups.flatMap((g) => g.cards).length;
    if (!n && i !== 1) continue;
    // a session's cards under its command
    const lines = col.groups.flatMap((g) => [...(g.command ? [g.title + ': ' + g.command] : []), ...g.cards.flatMap(row)]);
    // an empty lane (only "start now" is shown empty) says why under its title, once
    out.push(...frame(col.title + ' (' + n + ')' + (col.sub && lines.length ? ' · ' + col.sub : ''), lines.length ? lines : [col.sub], { heavy: i === 1 && now.length > 0 }));
  }
  if (offers.length) out.push('Goes together', ...offers.flatMap((o) => wrap(o, WIDTH - 2).map((l, i) => (i ? '  ' : '- ') + l)));
  return out;
}
