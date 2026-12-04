// The pages the owner sees without asking, one standalone HTML file each (lib/showpage.mjs opens it): everything inline, no
// network. The change page (npm run picture -- <topic> --built, and every hand-over): the session's real diff as a
// graph of files grouped by the app's parts, added green, changed orange, removed red, and the files that use a changed one grey;
// the imports as arrows, a link a project rule forbids red with the rule's reason; a click on a file shows its before and after
// (unified or side by side, only the changed stretches open); the review's findings pinned to their files. The plan page
// (npm run picture -- <topic>): the plan's picture as drawn by lib/diagram.mjs, with its verdict and facts. Pure: data in, HTML out.
import { diagramSvg } from './diagram.mjs';

export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// data in a script element: nothing in a file's text can close it or start markup
export const json = (v) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
// a fact as the picture writes it (Markdown): bold, code and a link's words kept, everything else escaped
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\x60([^\x60]+)\x60/g, '<code>$1</code>').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');

/** A unified diff of several files (git diff, any context) as { path: [[sign, text], ...] }; sign is ' ', '+' or '-'. A file
 * whose diff says it is binary gets null. Each file is found by its own header, so a path with spaces is read whole. */
export function parsePatch(text, paths) {
  const out = {};
  for (const chunk of String(text ?? '').split(/^diff --git /m).slice(1)) {
    const path = paths.find((p) => chunk.startsWith('a/' + p + ' b/' + p + '\n'));
    if (!path) continue;
    const at = chunk.indexOf('\n@@');
    if (/^Binary files .* differ$/m.test(at < 0 ? chunk : chunk.slice(0, at))) { out[path] = null; continue; }
    const lines = [];
    let inHunk = false;
    for (const l of chunk.split('\n')) {
      if (l.startsWith('@@')) { inHunk = true; continue; }
      if (!inHunk || l.startsWith('\\')) continue;
      if (l[0] === ' ' || l[0] === '+' || l[0] === '-') lines.push([l[0], l.slice(1).replace(/\r$/, '')]);
    }
    out[path] = lines;
  }
  return out;
}

/** The review's findings (workflow/specs/<topic>.review.txt, a numbered list as /review writes it) with the file each names:
 * [{ n, text, path, line }]; path is one of the paths given (a short path that ends one counts), or null when it names none. */
export function findingsOf(text, paths) {
  const items = [];
  for (const l of String(text ?? '').split(/\r?\n/)) {
    const m = /^\s*(?:>\s*)?(\d+)[.)]\s+(.*)$/.exec(l);
    if (m) items.push({ n: Number(m[1]), text: m[2].trim() });
    else if (items.length && /^\s*(?:>\s*)?\s+\S/.test(l) && !/Needed from you/i.test(l)) items.at(-1).text += ' ' + l.trim().replace(/^>\s*/, '');
  }
  return items.map((f) => {
    for (const m of f.text.matchAll(/([\w@()[\].-]+(?:\/[\w@()[\].-]+)*\.[A-Za-z]\w*)(?::(\d+))?/g)) {
      // "(src/a.ts:4)": the bracket around it is the sentence's, unless the path closes it, as in (auth)/page.ts
      const name = m[1].includes(')') ? m[1] : m[1].replace(/^[([]+/, '');
      const path = paths.find((p) => p === name || p.endsWith('/' + name));
      if (path) return { ...f, path, line: m[2] ? Number(m[2]) : null };
    }
    return { ...f, path: null, line: null };
  });
}


// a code name in a sentence meant for the owner: a file, a function, a constant, anything in backticks
// (a word like iPhone, macOS or Node.js is no code name: a camel name has two small letters first and a small one after the capital)
const CODE_NAME = /\x60[^\x60]+\x60|\b[a-z][\w-]*\.(?:[mc]?[jt]sx?|rs|py|go|css|html|json|md|sql|ya?ml)\b|\b[a-z]{2,}[A-Z][a-z][A-Za-z0-9]*\b|\b[A-Z][A-Z0-9]*_[A-Z0-9_]+\b|\b[a-z]+_[a-z0-9_]+\b|\b\w+\(\)/g;

/**
 * The top of the change page, as written for it: workflow/specs/<topic>.brief.txt, by the agent that built the change, before
 * the hand-over ("Headline: <what it does for the person>", then per thing people notice "Card: <title>", "Before: ...",
 * "Now: ...", and "Files: a.ts, b.ts" when the card should say whether its files were planned). Without one: the spec's
 * End state line as the headline and its "What the user sees" bullets, both written before the build. { headline, from:
 * 'brief' | 'plan' | null (where the headline comes from), wrote: the builder wrote any of it, cards: [{ title, before, now, files }],
 * seen: [text], names: [code names the written lines use] }.
 */
export function briefOf(text, spec) {
  const cards = [];
  let headline = null;
  for (const l of String(text ?? '').split(/\r?\n/)) {
    const m = /^\s*(headline|card|before|now|files)\s*:\s*(.*?)\s*$/i.exec(l);
    const k = m?.[1].toLowerCase();
    // an empty "Card:" still starts a card, so the lines under it never land in the one before
    if (!m || (!m[2] && k !== 'card')) continue;
    if (k === 'headline') headline = m[2];
    else if (k === 'card' || !cards.length) cards.push({ title: k === 'card' ? m[2] : '', before: '', now: '', files: [] });
    const c = cards.at(-1);
    if (k === 'before' || k === 'now') c[k] = m[2];
    if (k === 'files') c.files = m[2].split(',').map((f) => f.trim()).filter(Boolean);
  }
  const s = String(spec ?? '');
  // a line still as the template has it ("<the best version ...>") says nothing
  const said = (t) => (t && !t.startsWith('<') ? t : null);
  const end = said(/^End state:\s*(.+?)\s*$/im.exec(s)?.[1]?.split(/\s+This spec:/)[0].trim());
  const sees = /^## What the user sees\s*$([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(s)?.[1] ?? '';
  const seen = sees.split(/\r?\n/).filter((l) => /^\s*[-*]\s+\S/.test(l)).map((l) => l.replace(/^\s*[-*]\s+/, '').replace(/\s*Test:.*$/, '').trim()).filter((t) => said(t) && !/^none\b/i.test(t));
  const from = headline ? 'brief' : end ? 'plan' : null;
  const kept = cards.filter((c) => c.title || c.before || c.now);
  const written = [headline, ...kept.flatMap((c) => [c.title, c.before, c.now])].join('\n');
  return { headline: headline ?? end, from, wrote: !!headline || kept.length > 0, cards: kept, seen, names: [...new Set(written.match(CODE_NAME) ?? [])] };
}

/** What a file says it is for, from its diff lines: the first sentence of the comment it opens with, cut to about 90 characters;
 * '' when it opens with code. A removed file is read as it was. */
export function openingWords(lines) {
  const all = lines ?? [];
  const kept = all.some(([s]) => s !== '-') ? all.filter(([s]) => s !== '-') : all;
  const out = [];
  for (const [, t] of kept) {
    const l = t.trim();
    if (!out.length && (!l || l.startsWith('#!') || /^['"]use strict['"];?$/.test(l))) continue;
    // a # comment has a space after it: a style sheet's #id and Rust's #[...] are code
    const m = /^(?:\/\/[/!]?|#(?=\s|$)|\/\*\*?|\*\/?|--|<!--|"""|''')\s?(.*?)(?:\*\/|-->|"""|''')?$/.exec(l);
    if (!m) break;
    if (m[1]) out.push(m[1]);
    else if (out.length) break;
  }
  const first = out.join(' ').split(/(?<=[.;:!?])\s|\s—\s/)[0].replace(/[.:;]$/, '').trim();
  const cut = first.lastIndexOf(' ', 88);
  return first.length <= 90 ? first : first.slice(0, cut > 40 ? cut : 88) + '…';
}

const CSS = ':root{color-scheme:light dark;--bg:#fbfbfa;--panel:#fff;--line:#e3e2de;--text:#1f1f1d;--muted:#6b6a66;--add:#2e8b57;--chg:#c27400;--del:#d33;--aff:#8a8a8a;--addbg:#2e8b571f;--delbg:#dd333317;--pick:#2563eb}' +
  '@media (prefers-color-scheme:dark){:root{--bg:#161615;--panel:#1f1f1e;--line:#353532;--text:#ecebe8;--muted:#9c9a95;--addbg:#2e8b5733;--delbg:#dd333330;--pick:#7aa2ff}}' +
  '*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}' +
  'header{padding:16px 20px 10px;border-bottom:1px solid var(--line)}h1{font-size:18px;margin:0 0 6px}h2{font-size:15px;margin:14px 0 6px}.quiet{color:var(--muted)}' +
  '.verdict{display:inline-block;font-weight:600;border-radius:6px;padding:1px 8px;margin-right:6px}.Fits{background:var(--addbg);color:var(--add)}.Watch{background:#c274002a;color:var(--chg)}' +
  '.plus{color:var(--add)}.minus{color:var(--del)}.legend{margin-top:6px;font-size:12.5px}.legend span{margin-right:12px;white-space:nowrap}.legend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:4px;vertical-align:-1px}' +
  'ul.list,ol.list{margin:4px 0;padding-left:20px}.list li{margin:2px 0}a.jump{color:var(--pick);cursor:pointer;text-decoration:underline}' +
  'svg.diagram{max-width:none;height:auto}svg.diagram text{fill:var(--text);font-size:13px}svg.diagram text.small{fill:var(--muted);font-size:11.5px}svg.diagram .box{fill:var(--panel)}svg.diagram .tag{fill:var(--bg)}svg.diagram .node,svg.diagram .edge{color:var(--muted)}svg.diagram .head{fill:var(--muted)}' +
  'main.plan{padding:4px 20px 30px;max-width:1100px}figure{margin:12px 0;overflow-x:auto}code{font:12.5px ui-monospace,Consolas,monospace}';

/** A page: one HTML file, its own style and script, nothing loaded from anywhere (its policy tells the browser so too). */
export const shell = (title, css, body, script = '') => '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'">' +
  '<title>' + esc(title) + '</title><style>' + CSS + css + '</style></head><body>' + body + (script ? '<script>' + script + '</script>' : '') + '</body></html>\n';
const verdictHtml = (v) => (v ? '<span><span class="verdict ' + esc(v.word) + '">' + esc(v.word) + '</span>' + esc(v.text) + '</span>' : '');

/** The plan's picture as a page: { topic, verdict, intro, mermaid, inside: { title, mermaid }, facts, files: [{ path, fresh, gone }] }. */
export function planPageHtml({ topic, verdict = null, intro = '', mermaid = null, inside = null, facts = [], files = [] }) {
  const svg = (m) => diagramSvg(m) ?? '<pre>' + esc(m) + '</pre>';
  const body = '<header><h1>What ' + esc(topic) + ' changes, as planned</h1>' + verdictHtml(verdict) + '</header>' +
    '<main class="plan"><p class="quiet">' + esc(intro) + '</p>' + (mermaid ? '<figure>' + svg(mermaid) + '</figure>' : '') +
    (inside ? '<h2>' + esc(inside.title) + '</h2><figure>' + svg(inside.mermaid) + '</figure>' : '') +
    '<ul class="list">' + facts.map((f) => '<li>' + inline(f) + '</li>').join('') + '</ul>' +
    (files.length ? '<h2>The files (' + files.length + ')</h2><ul class="list">' + files.map((f) => '<li><code>' + esc(f.path) + '</code> ' + (f.fresh ? '(new)' : f.gone ? '(deleted)' : '(changes)') + '</li>').join('') + '</ul>' : '') + '</main>';
  return shell('Plan: ' + topic, '', body);
}


const BRIEF_CSS = 'main.brief{max-width:1080px;margin:0 auto;padding:26px 24px 40px}.eyebrow{color:var(--muted);font-size:13px}main.brief h1{font-size:30px;line-height:1.2;margin:6px 0 4px}' +
  '.from{color:var(--muted);font-size:11.5px;margin:2px 0 0}.warn{color:var(--chg);font-size:13px;margin:6px 0}main.brief h2{font-size:12.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin:30px 0 10px}' +
  '.box{border:1px solid var(--line);border-radius:12px;background:var(--panel);padding:16px 18px}.box.vWatch{border-color:var(--chg);background:#c2740014}.box .word{font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase}.box.vWatch .word{color:var(--chg)}.box.vFits .word{color:var(--add)}' +
  '.box .say{font-size:16px;margin:4px 0 8px}.chips{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.chip{border-radius:999px;padding:2px 10px;font-size:13px;border:1px solid var(--line)}.chip.on{background:var(--chg);border-color:var(--chg);color:#fff}' +
  '.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:14px}.card h3{margin:0 0 10px;font-size:17px;display:flex;justify-content:space-between;gap:8px}.card h3 small{color:var(--chg);font-size:12px;font-weight:600}' +
  '.lbl{font-size:11px;font-weight:700;letter-spacing:.05em;color:var(--muted);margin-top:8px}.lbl.now{color:var(--add)}.card p{margin:2px 0}' +
  'table.plan{width:100%;border-collapse:collapse}table.plan td{padding:10px 6px;border-top:1px solid var(--line);vertical-align:middle}table.plan td:first-child{white-space:nowrap;padding-right:18px}table.plan td.dots{white-space:normal;width:34%}table.plan td.words{color:var(--muted)}table.plan td.words.not{color:var(--chg)}' +
  'a.dot{display:inline-block;width:16px;height:16px;border-radius:50%;margin:2px;background:var(--pick)}a.dot.not{background:var(--chg)}a.dot.none{background:var(--aff)}a.dot.removed{background:transparent;border:2.5px solid var(--del)}.key{float:right;font-size:12.5px;color:var(--muted);text-transform:none;letter-spacing:0}.key i{display:inline-block;width:10px;height:10px;border-radius:50%;margin:0 4px 0 12px}' +
  'footer.foot{display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;border-top:1px solid var(--line);margin-top:30px;padding-top:14px;color:var(--muted)}main.brief a{color:var(--pick)}.back{font-size:13px;color:var(--pick);margin-left:12px}';

/** The brief, the page's first level: what the change does for people, its verdict and reach, the Before/Now cards, and the
 * plan against what was built; every file and the code are behind "The details" (#details, the second view). */
function briefHtml(d) {
  const b = d.brief ?? { headline: null, from: null, cards: [], seen: [], names: [] };
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const name = new Map(d.parts.map((p) => [p.part, p.name]));
  const app = d.nodes.filter((n) => n.app && n.kind !== 'affected');
  const added = app.reduce((s, n) => s + n.added, 0);
  const about = added < 100 ? String(added) : 'about ' + Number(added.toPrecision(2)).toLocaleString('en');
  const at = (id, line) => '#details=' + encodeURIComponent(id) + (line ? '@' + line : '');
  const from = (t) => '<p class="from">' + t + '</p>';
  const WRITTEN = 'Written by the agent that built it.', STALE = 'Written by the agent that built it, before its last change: it may be out of date.';
  let h = '<main class="brief" id="brief"><div class="eyebrow">' + esc(d.topic) + ' · ' + plural(app.length, 'file') + ' in the app, ' + about + ' new lines</div>' +
    '<h1>' + esc(b.headline ?? 'What ' + d.topic + ' changes') + '</h1>' +
    (b.from === 'brief' ? from(b.stale ? STALE : WRITTEN) : b.from === 'plan' ? from("The plan's end state, written before the build.") : '') +
    (b.names.length ? '<p class="warn">The written lines use names from the code (' + esc(b.names.join(', ')) + '): this page is meant to be read without them.</p>' : '');
  // the verdict, and how far it reached: the parts it changes, named, and the parts that use them
  const changedParts = [...new Set(app.map((n) => n.part))];
  const usingParts = [...new Set(d.nodes.filter((n) => n.kind === 'affected').map((n) => n.part))].filter((p) => !changedParts.includes(p));
  const bad = d.links.filter((l) => l.bad), byId = new Map(d.nodes.map((n) => [n.id, n]));
  const v = d.verdict;
  h += '<div class="box v' + esc(v?.word ?? '') + '" style="margin-top:22px">' + (v ? '<div class="word">' + (v.word === 'Watch' ? 'Worth a look' : 'Fits') + '</div><div class="say">' + esc(v.text) + '</div>' : '') +
    (changedParts.length ? '<div>It changes ' + plural(changedParts.length, 'part') + (d.appParts ? " of the app's " + d.appParts : '') + ':</div><div class="chips">' + changedParts.map((p) => '<span class="chip on">' + esc(name.get(p) ?? p) + '</span>').join('') + '</div>' : '') +
    (usingParts.length ? '<div>' + plural(usingParts.length, 'more part') + ' use what changed:</div><div class="chips">' + usingParts.map((p) => '<span class="chip">' + esc(name.get(p) ?? p) + '</span>').join('') + '</div>' : '') +
    (bad.length ? '<div class="lbl" style="color:var(--del)">BREAKS A RULE</div>' + bad.map((l) => '<p><a href="' + at(l.from) + '">' + esc(l.bad.why || l.bad.rule) + '</a> (' + esc(name.get(byId.get(l.from)?.part) ?? '') + ' reaches into ' + esc(name.get(byId.get(l.to)?.part) ?? '') + ')</p>').join('') : '') +
    (d.findings.length ? '<div class="lbl">THE REVIEW FOUND</div><ol class="list">' + d.findings.map((f) => '<li>' + (f.id ? '<a href="' + at(f.id, f.line) + '">' + esc(f.text) + '</a>' : esc(f.text)) + '</li>').join('') + '</ol>' : '') + '</div>';
  // what is different now, as written for this page; else what the plan said people would see
  const isNot = (c) => c.files.some((f) => app.some((n) => n.unplanned && (n.path === f || n.path.endsWith('/' + f))));
  if (b.cards.length) h += '<h2>What is different now</h2><div class="cards">' + b.cards.map((c) => '<section class="box card"><h3>' + esc(c.title) + '</h3>' + (isNot(c) ? '<div class="lbl" style="color:var(--chg);margin:-6px 0 4px">PARTLY NOT IN THE PLAN</div>' : '') +
    (c.before ? '<div class="lbl">BEFORE</div><p>' + esc(c.before) + '</p>' : '') + (c.now ? '<div class="lbl now">NOW</div><p>' + esc(c.now) + '</p>' : '') + '</section>').join('') + '</div>' + from(b.stale ? STALE : WRITTEN);
  else if (b.seen.length) h += '<h2>What the plan said people would see</h2><ul class="list">' + b.seen.map((t) => '<li>' + inline(t) + '</li>').join('') + '</ul>' + from('From the plan, written before the build: the agent wrote no Before and Now for this page.');
  // the plan against what was built: a row per part, a dot per file
  const rows = d.parts.filter((p) => app.some((n) => n.part === p.part));
  if (rows.length) {
    h += '<h2>' + (d.planned ? 'The plan against what was built<span class="key"><i style="background:var(--pick)"></i>in the plan<i style="background:var(--chg)"></i>not in the plan</span>' : 'What was built, by part') + '</h2><div class="box"><table class="plan">';
    for (const p of rows) {
      const ns = app.filter((n) => n.part === p.part), not = ns.filter((n) => n.unplanned);
      const short = (w) => { const t = w.split(' (')[0].replace(/…$/, ''); const at = t.lastIndexOf(' ', 58), c = t.length <= 60 ? t : t.slice(0, at > 25 ? at : 58) + '…'; return /^[A-Z][a-z]/.test(c) ? c[0].toLowerCase() + c.slice(1) : c; };
      const words = [...new Set(not.map((n) => n.what).filter(Boolean).map(short))];
      const say = !d.planned ? '' : !not.length ? 'all as planned' : 'not in the plan: ' + (words.length ? words.slice(0, 3).join('; ') : plural(not.length, 'file')) + (not.length > Math.min(words.length, 3) ? ' (and ' + (not.length - Math.min(words.length, 3)) + ' more)' : '');
      h += '<tr><td>' + esc(p.name) + '</td><td class="dots">' + ns.map((n) => '<a class="dot ' + (!d.planned ? 'none' : n.unplanned ? 'not' : '') + (n.kind === 'removed' ? ' removed' : '') + '" href="' + at(n.id) + '" title="' + esc(n.path.slice(n.path.lastIndexOf('/') + 1)) + (n.kind === 'removed' ? ' (removed)' : n.kind === 'added' ? ' (new)' : '') + '"></a>').join('') + '</td><td class="words' + (not.length ? ' not' : '') + '">' + esc(say) + '</td></tr>';
    }
    h += '</table><p class="from">' + (d.planned ? 'One dot is one file. ' : 'The plan named no files, so nothing is compared. ') + 'Click a dot to open it. Read from the code and the plan.</p></div>';
  }
  // the footer: what to tidy later, and the way into every file
  const ids = new Set(app.map((n) => n.id)), seen = new Set(), pairs = [];
  for (const l of d.links) if (ids.has(l.from) && ids.has(l.to) && l.from !== l.to && d.links.some((x) => x.from === l.to && x.to === l.from) && !seen.has(l.to + ' ' + l.from)) { seen.add(l.from + ' ' + l.to); pairs.push(byId.get(l.from).part); }
  const rest = d.nodes.filter((n) => !n.app && n.kind !== 'affected').length;
  h += '<footer class="foot"><span>' + (pairs.length ? 'For a clean-up later: ' + (pairs.length === 1 ? 'one pair' : pairs.length + ' pairs') + ' of files in ' + [...new Set(pairs.map((p) => name.get(p) ?? p))].join(', ') + ' lean on each other in both directions.' : '') + '</span>' +
    '<a href="#details">The details: every file' + (rest ? ' (' + rest + ' outside the app: tests, docs and the like)' : '') + ', and the code</a></footer></main>';
  return h;
}

const PAGE_CSS = '.top{display:flex;flex-wrap:wrap;gap:6px 18px;align-items:center;margin-top:4px}label.only{cursor:pointer;user-select:none}' +
  '.wrap{display:grid;grid-template-columns:minmax(320px,1.2fr) minmax(380px,1fr);height:calc(100vh - var(--head,120px))}@media (max-width:900px){.wrap{grid-template-columns:1fr;height:auto}}' +
  '#graph{position:relative;overflow:auto;padding:14px;border-right:1px solid var(--line)}#cols{display:flex;gap:56px;align-items:flex-start;position:relative;z-index:1;width:max-content}' +
  '.col{width:210px}.col h3{font-size:13px;margin:0}.col .path{font-size:11.5px;color:var(--muted);margin-bottom:6px;overflow-wrap:anywhere}' +
  '.node{display:block;width:100%;text-align:left;margin:0 0 7px;padding:5px 8px;border-radius:6px;border:1.5px solid var(--aff);background:var(--panel);color:var(--text);font:inherit;cursor:pointer;position:relative}' +
  '.node .name{display:block;font-weight:600;font-size:13px;overflow-wrap:anywhere}.node .sub{display:block;font-size:11.5px;color:var(--muted)}' +
  '.node.added{border-color:var(--add);background:var(--addbg)}.node.changed{border-color:var(--chg)}.node.removed{border-color:var(--del);background:var(--delbg)}.node.removed .name{text-decoration:line-through}.node.affected{border-style:dashed;color:var(--muted)}' +
  '.node.picked{outline:2.5px solid var(--pick);outline-offset:1px}.node .pin{position:absolute;top:-8px;right:-6px;background:var(--del);color:#fff;border-radius:9px;font-size:11px;padding:0 6px;font-weight:700}' +
  '.hide{display:none!important}#wires{position:absolute;left:0;top:0;pointer-events:none;z-index:0}#wires path{fill:none;stroke:var(--aff);stroke-width:1.4;opacity:.75}#wires path.bad{stroke:var(--del);stroke-width:3;opacity:1;pointer-events:stroke}' +
  '#diff{overflow:auto;background:var(--panel)}#diff .bar{position:sticky;top:0;background:var(--panel);border-bottom:1px solid var(--line);padding:10px 14px;z-index:2}#diff .bar h2{margin:0 0 4px;font-size:14px;overflow-wrap:anywhere}' +
  '.modes{margin-top:6px}.modes button{font:inherit;font-size:12.5px;border:1px solid var(--line);background:var(--bg);color:var(--text);padding:2px 10px;cursor:pointer}.modes button.on{background:var(--pick);color:#fff;border-color:var(--pick)}.modes button:first-child{border-radius:5px 0 0 5px}.modes button:last-child{border-radius:0 5px 5px 0}' +
  '.note{margin:4px 0;font-size:13px}.note.bad{color:var(--del)}' +
  'table.code{border-collapse:collapse;width:100%;font:12.5px/1.5 ui-monospace,Consolas,monospace;tab-size:4}table.code td{padding:0 8px;vertical-align:top;white-space:pre-wrap;word-break:break-all}table.code td.n{color:var(--muted);text-align:right;user-select:none;width:1%;white-space:nowrap}' +
  'td.t.add{background:var(--addbg)}td.t.del{background:var(--delbg)}tr.mark td{background:#dd333340}td.t.add::before{content:"+ ";color:var(--add)}td.t.del::before{content:"- ";color:var(--del)}' +
  'tr.gap td{background:var(--bg);color:var(--pick);cursor:pointer;text-align:center;font-family:system-ui,sans-serif}.empty{padding:30px;color:var(--muted)}';

/**
 * The change page. data: { topic, verdict, totals: { files, added, removed }, skipped, parts: [{ part, name }] in drawing order,
 *   nodes: [{ id, path, part, kind: 'added'|'changed'|'removed'|'affected', added, removed, unplanned, lines: [[sign, text]] | null }],
 *   links: [{ from, to, bad: { rule, why } | null }] (node ids), findings: [{ n, text, id, line }] (id: the node it is pinned to) }.
 * A file's text goes in as data and is shown as text, never as markup.
 */
export function changePageHtml(data) {
  const d = { ...data, nodes: (data.nodes ?? []).map((n) => (n.app && n.unplanned && n.what == null ? { ...n, what: openingWords(n.lines) } : n)), links: data.links ?? [], findings: data.findings ?? [], parts: data.parts ?? [] };
  const t = d.totals ?? { files: 0, added: 0, removed: 0 };
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const bad = d.links.filter((l) => l.bad);
  const byId = new Map(d.nodes.map((n) => [n.id, n]));
  const head = '<header><h1>The details: every file ' + esc(d.topic) + ' changes<a class="back" href="#">back to the brief</a></h1><div class="top">' + verdictHtml(d.verdict) +
    '<span><b>' + plural(t.files, 'file') + '</b> · <b class="plus">+' + t.added + '</b> <b class="minus">−' + t.removed + '</b>' + (d.skipped ? ' <span class="quiet">(' + plural(d.skipped, 'binary or generated file') + ' left out)</span>' : '') + '</span>' +
    '<label class="only"><input type="checkbox" id="only"> Only what needs a look (<span id="lookn"></span>)</label></div>' +
    '<div class="legend quiet"><span><i style="background:var(--add)"></i>added</span><span><i style="background:var(--chg)"></i>changed</span><span><i style="background:var(--del)"></i>removed</span><span><i style="background:var(--aff)"></i>not changed, uses a changed file</span><span>arrow: uses</span><span style="color:var(--del)">red arrow: breaks a rule</span></div>' +
    (d.findings.length ? '<h2>The review found</h2><ol class="list">' + d.findings.map((f, i) => '<li>' + (f.id ? '<a class="jump" data-f="' + i + '">' + esc(f.text) + '</a>' : esc(f.text)) + '</li>').join('') + '</ol>' : '') +
    (bad.length ? '<h2>Breaks a rule</h2><ul class="list">' + bad.map((l) => '<li><a class="jump" data-node="' + esc(l.from) + '">' + esc(byId.get(l.from)?.path) + '</a> uses ' + esc(byId.get(l.to)?.path) + ': ' + esc(l.bad.why || l.bad.rule) + '</li>').join('') + '</ul>' : '') +
    '</header>';
  const body = briefHtml(d) + '<div id="details" class="hide">' + head + '<div class="wrap"><div id="graph"><svg id="wires"></svg><div id="cols"></div></div><div id="diff"><div class="empty">Click a file to see its before and after.</div></div></div></div>' +
    '<script type="application/json" id="data">' + json(d) + '</script>';
  return shell('Change: ' + d.topic, BRIEF_CSS + PAGE_CSS, body, '(' + client.toString() + ')(JSON.parse(document.getElementById("data").textContent));');
}

/* The page's own script, run in the browser: it draws the columns and the arrows, and a file's diff only when the file is
 * clicked, so a big change stays quick (nothing of a diff is built before it is asked for). */
function client(D) {
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const byId = new Map(D.nodes.map((n) => [n.id, n]));
  const pins = new Map();
  D.findings.forEach((f) => { if (f.id) pins.set(f.id, (pins.get(f.id) || 0) + 1); });
  const badOf = (id) => D.links.filter((l) => l.bad && (l.from === id || l.to === id));
  // what needs a look: a red link, a removed file, a file the plan did not name, a finding
  const looks = (n) => n.kind === 'removed' || n.unplanned || badOf(n.id).length > 0 || pins.has(n.id);
  const graph = document.getElementById('graph'), cols = document.getElementById('cols'), wires = document.getElementById('wires'), diff = document.getElementById('diff');
  const boxes = new Map();
  let mode = 'unified', picked = null, only = false;
  for (const p of D.parts) {
    const col = el('section', 'col');
    col.append(el('h3', null, p.name), el('div', 'path', p.part === '.' ? 'top folder' : p.part));
    for (const n of D.nodes.filter((x) => x.part === p.part)) {
      const b = el('button', 'node ' + n.kind);
      b.append(el('span', 'name', n.path.slice(n.path.lastIndexOf('/') + 1)));
      const sub = n.kind === 'affected' ? 'not changed' : { removed: 'removed', added: 'new', changed: 'changed' }[n.kind] + ' · +' + n.added + ' −' + n.removed + (n.unplanned ? ' · not in the plan' : '');
      b.append(el('span', 'sub', sub));
      if (pins.has(n.id)) b.append(el('span', 'pin', String(pins.get(n.id))));
      b.title = n.path;
      b.onclick = () => pick(n.id);
      boxes.set(n.id, b);
      col.append(b);
    }
    cols.append(col);
  }
  document.getElementById('lookn').textContent = String(D.nodes.filter(looks).length);
  const NS = 'http://www.w3.org/2000/svg';
  const svgEl = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  function draw() {
    wires.setAttribute('width', String(cols.scrollWidth + 60));
    wires.setAttribute('height', String(cols.scrollHeight + 40));
    wires.replaceChildren();
    const defs = svgEl('defs', {});
    for (const [id, color] of [['h', 'var(--aff)'], ['hb', 'var(--del)']]) {
      const m = svgEl('marker', { id, viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse' });
      m.append(svgEl('path', { d: 'M0,0 L10,5 L0,10 z', style: 'fill:' + color + ';stroke:none' }));
      defs.append(m);
    }
    wires.append(defs);
    const g = graph.getBoundingClientRect();
    const at = (b) => { const r = b.getBoundingClientRect(); return { l: r.left - g.left + graph.scrollLeft, r: r.right - g.left + graph.scrollLeft, y: r.top - g.top + graph.scrollTop + r.height / 2 }; };
    for (const l of D.links) {
      const a = boxes.get(l.from), b = boxes.get(l.to);
      if (!a || !b || a.classList.contains('hide') || b.classList.contains('hide')) continue;
      const p = at(a), q = at(b);
      let d;
      // the same column: a loop out to the right; else from the side that faces the other file
      if (Math.abs(p.l - q.l) < 5) { const x = p.r + 26; d = 'M' + p.r + ',' + p.y + ' C' + x + ',' + p.y + ' ' + x + ',' + q.y + ' ' + q.r + ',' + q.y; }
      else if (q.l > p.l) { const m = (p.r + q.l) / 2; d = 'M' + p.r + ',' + p.y + ' C' + m + ',' + p.y + ' ' + m + ',' + q.y + ' ' + q.l + ',' + q.y; }
      else { const m = (p.l + q.r) / 2; d = 'M' + p.l + ',' + p.y + ' C' + m + ',' + p.y + ' ' + m + ',' + q.y + ' ' + q.r + ',' + q.y; }
      const path = svgEl('path', { d, 'marker-end': 'url(#' + (l.bad ? 'hb' : 'h') + ')' });
      if (l.bad) { path.setAttribute('class', 'bad'); const t = svgEl('title', {}); t.textContent = 'Breaks a rule: ' + (l.bad.why || l.bad.rule); path.append(t); }
      wires.append(path);
    }
  }
  function filter() {
    for (const n of D.nodes) boxes.get(n.id).classList.toggle('hide', only && !looks(n));
    for (const c of cols.children) c.classList.toggle('hide', !c.querySelector('.node:not(.hide)'));
    draw();
  }
  document.getElementById('only').onchange = (e) => { only = e.target.checked; filter(); };
  // a diff's rows, numbered, in stretches: open within 3 lines of a change, folded elsewhere
  function stretches(lines) {
    let o = 1, w = 1;
    const rows = lines.map(([s, t]) => { const r = { s, t, o: s === '+' ? null : o, n: s === '-' ? null : w }; if (s !== '+') o++; if (s !== '-') w++; return r; });
    const open = rows.map(() => false);
    rows.forEach((r, i) => { if (r.s !== ' ') for (let k = Math.max(0, i - 3); k <= Math.min(rows.length - 1, i + 3); k++) open[k] = true; });
    const out = [];
    for (let i = 0; i < rows.length;) { let j = i; while (j < rows.length && open[j] === open[i]) j++; out.push({ open: open[i], rows: rows.slice(i, j) }); i = j; }
    return out;
  }
  const cell = (cls, text) => el('td', cls, text == null ? '' : String(text));
  const signed = (r) => 't' + (r && r.s === '+' ? ' add' : r && r.s === '-' ? ' del' : '');
  function trsOf(rows) {
    const out = [];
    const tr = (o, n) => { const x = el('tr'); x.dataset.o = o == null ? '' : o; x.dataset.n = n == null ? '' : n; out.push(x); return x; };
    if (mode === 'unified') { for (const r of rows) tr(r.o, r.n).append(cell('n', r.o), cell('n', r.n), cell(signed(r), r.t)); return out; }
    for (let i = 0; i < rows.length;) {
      if (rows[i].s === ' ') { const r = rows[i++]; tr(r.o, r.n).append(cell('n', r.o), cell('t', r.t), cell('n', r.n), cell('t', r.t)); continue; }
      const dels = [], adds = [];
      while (i < rows.length && rows[i].s === '-') dels.push(rows[i++]);
      while (i < rows.length && rows[i].s === '+') adds.push(rows[i++]);
      for (let k = 0; k < Math.max(dels.length, adds.length); k++) {
        const a = dels[k], b = adds[k];
        tr(a && a.o, b && b.n).append(cell('n', a && a.o), cell(signed(a), a && a.t), cell('n', b && b.n), cell(signed(b), b && b.t));
      }
    }
    return out;
  }
  function show(n, line) {
    diff.replaceChildren();
    const bar = el('div', 'bar');
    bar.append(el('h2', null, n.path));
    const kind = { added: 'New file', changed: 'Changed', removed: 'Removed', affected: 'Not changed: it uses a file this change touches' }[n.kind];
    bar.append(el('div', 'quiet', kind + (n.kind === 'affected' ? '' : ' · +' + n.added + ' −' + n.removed) + (n.unplanned ? ' · the plan did not name it' : '')));
    for (const l of badOf(n.id)) bar.append(el('div', 'note bad', 'Breaks a rule: ' + byId.get(l.from).path + ' uses ' + byId.get(l.to).path + (l.bad.why ? ': ' + l.bad.why : ' (' + l.bad.rule + ')')));
    for (const f of D.findings.filter((x) => x.id === n.id)) bar.append(el('div', 'note bad', 'Review: ' + f.text));
    if (n.lines && n.lines.length) {
      const modes = el('div', 'modes');
      for (const [m, label] of [['unified', 'Unified'], ['split', 'Side by side']]) { const b = el('button', m === mode ? 'on' : '', label); b.onclick = () => { mode = m; show(n, line); }; modes.append(b); }
      bar.append(modes);
    }
    diff.append(bar);
    if (!n.lines || !n.lines.length) { diff.append(el('div', 'empty', n.kind === 'affected' ? 'This file did not change. It is here because it uses a file that did.' : 'No lines to show.')); return; }
    const table = el('table', 'code');
    for (const s of stretches(n.lines)) {
      if (s.open) { table.append(...trsOf(s.rows)); continue; }
      const gap = el('tr', 'gap'), td = el('td', null, '··· ' + s.rows.length + ' unchanged line' + (s.rows.length === 1 ? '' : 's') + ' (click to open)');
      td.colSpan = mode === 'unified' ? 3 : 4;
      gap.append(td);
      gap.onclick = () => gap.replaceWith(...trsOf(s.rows));
      table.append(gap);
    }
    diff.append(table);
    if (line) {
      const hit = table.querySelector('tr[data-n="' + line + '"]') || table.querySelector('tr[data-o="' + line + '"]');
      if (hit) { hit.classList.add('mark'); hit.scrollIntoView({ block: 'center' }); }
    }
  }
  function pick(id, line) {
    if (picked) boxes.get(picked).classList.remove('picked');
    picked = id;
    const b = boxes.get(id);
    b.classList.add('picked');
    b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    show(byId.get(id), line);
  }
  for (const a of document.querySelectorAll('a.jump')) a.onclick = () => { const f = a.dataset.f != null ? D.findings[Number(a.dataset.f)] : null; if (f) pick(f.id, f.line); else pick(a.dataset.node); };
  window.addEventListener('resize', draw);
  // opened on the first finding, else the first file that needs a look, else the biggest change of the first part
  const order = D.parts.flatMap((p) => D.nodes.filter((n) => n.part === p.part && n.kind !== 'affected').sort((a, b) => b.added + b.removed - a.added - a.removed));
  const first = D.findings.find((f) => f.id) || order.find(looks) || order[0];
  // the brief first; #details (or #details=<file id>, from a dot or a finding) shows every file, drawn only once it is seen
  const brief = document.getElementById('brief'), details = document.getElementById('details');
  function route() {
    const m = /^#details(?:=(.+?)(?:@(\d+))?)?$/.exec(location.hash);
    brief.classList.toggle('hide', !!m);
    details.classList.toggle('hide', !m);
    if (!m) return;
    document.documentElement.style.setProperty('--head', details.querySelector('header').offsetHeight + 'px');
    // to the top first: pick() then scrolls the file's marked line into view
    window.scrollTo(0, 0);
    filter();
    const id = m[1] ? decodeURIComponent(m[1]) : null;
    if (id && byId.has(id)) pick(id, m[2] ? Number(m[2]) : null);
    else if (!picked && first) pick(first.id, first.line);
  }
  window.addEventListener('hashchange', route);
  route();
}
