// The pages the owner sees without asking, one standalone HTML file each (lib/showpage.mjs opens it): everything inline, no
// network. The change page (npm run picture -- <topic> --built, and every hand-over): the session's real diff as a
// graph of files grouped by the app's parts, added green, changed orange, removed violet, and the files that use a changed one grey;
// the imports as arrows, a link a project rule forbids red with the rule's reason; a click on a file shows its before and after
// (unified or side by side, only the changed stretches open); the review's findings pinned to their files. The plan page
// (npm run picture -- <topic>): in the same look, the plan's End state, its verdict, the way a request goes, the parts with a
// dot per file and what to look at; the diagram (lib/diagram.mjs) and the files folded. Pure: data in, HTML out.
import { briefSections, sectionsAt, sectionWords } from './briefsteps.mjs';
import { diagramSvg } from './diagram.mjs';
import { sayValue } from './figures.mjs';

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
 * End state line as the headline, written before the build. { headline, from:
 * 'brief' | 'plan' | null (where the headline comes from), wrote: the builder wrote any of it, cards: [{ title, before, now, files }],
 * names: [code names the written lines use] }.
 */
export function briefOf(text, spec) {
  const cards = [], named = [], whys = [], tries = [];
  let headline = null, open = null;
  // the sections (a rule, a strip, the path, the steps: lib/briefsteps.mjs) come after the cards, and are theirs
  const all = String(text ?? ''), at = sectionsAt(all), sections = briefSections(all);
  for (const l of (at < 0 ? all : all.slice(0, at)).split(/\r?\n/)) {
    const m = /^\s*(headline|card|before|now|files|name)\s*:\s*(.*?)\s*$/i.exec(l);
    const k = m?.[1].toLowerCase();
    // a figure the script found, named by the builder: its code name, then a few words (the words alone are shown)
    if (k === 'name') { const [code, words] = m[2].split(/\s*\|\s*/); named.push({ code: code.trim(), t: (words ?? '').trim() }); continue; }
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
  const from = headline ? 'brief' : end ? 'plan' : null;
  const kept = cards.filter((c) => c.title || c.before || c.now);
  // why a file the plan did not name is in the change: its file, then one line; anywhere, beside its Step too
  for (const l of all.split(/\r?\n/)) { const w = /^\s*why\s*:\s*(.*?)\s*\|\s*(.*?)\s*$/i.exec(l); if (w && w[1] && w[2]) whys.push({ file: w[1], t: w[2] }); }
  // how the owner tries it, anywhere too: where to open it, then a step each, what to do | what should appear (the first bar)
  for (const l of all.split(/\r?\n/)) {
    const m = /^\s*(open|try)\s*:\s*(.*?)\s*$/i.exec(l);
    if (!m?.[2]) continue;
    if (m[1].toLowerCase() === 'open') { open = m[2]; continue; }
    const bar = m[2].indexOf('|');
    tries.push(bar < 0 ? { do: m[2], see: '' } : { do: m[2].slice(0, bar).trim(), see: m[2].slice(bar + 1).trim() });
  }
  // the word limits (a card's title and values six words each, a step's sentence and its before ten): longer is said at the
  // hand-over, to be shortened, and never shown cut
  const long = [], words = (t) => (t.match(/\S+/g) ?? []).length;
  const cut = (t, n, what) => { if (words(t) > n) long.push(what + ' has ' + words(t) + ' words, at most ' + n + ': "' + t + '"'); return t; };
  if (headline && words(headline) > 15) long.push('Headline: has ' + words(headline) + ' words, at most 15 (one sentence)');
  for (const c of kept) { cut(c.title, 6, 'Card:'); cut(c.before, 6, 'Before:'); cut(c.now, 6, 'Now:'); }
  for (const st of sections.steps) for (const r of st.rows) { cut(r.t, 10, 'a step'); cut(r.before, 10, "a step's before"); }
  for (const t of tries) { cut(t.do, 14, 'Try:'); cut(t.see, 10, "Try:'s what should appear"); }
  if (tries.length > 3) long.push('Try: ' + tries.length + ' lines, at most 3: the page shows the first three');
  const cardWords = kept.reduce((n, c) => n + words(c.title) + words(c.before) + words(c.now), 0);
  if (cardWords > 60) long.push('the cards have ' + cardWords + ' words, at most 60: say less, or leave it to the figures');
  const written = [headline, ...kept.flatMap((c) => [c.title, c.before, c.now]), ...named.map((x) => x.t).filter(Boolean), ...tries.flatMap((t) => [t.do, t.see]), sectionWords(sections)].join('\n');
  const any = sections.rules.length + sections.strips.length + sections.steps.length + (sections.path ? 1 : 0);
  return { headline: headline ?? end, from, wrote: !!headline || kept.length > 0 || any > 0 || named.length > 0 || whys.length > 0 || tries.length > 0 || !!open, cards: kept, named, whys, tries: tries.slice(0, 3), open, long, sections, names: [...new Set(written.match(CODE_NAME) ?? [])] };
}

/** What a file says it is for, from its diff lines: the first sentence of the comment it opens with, at most 90 characters;
 * '' when it opens with code or the sentence is longer (never cut: a cut sentence reads worse than none). A removed file is
 * read as it was. */
export function openingWords(lines) {
  const all = lines ?? [];
  const kept = all.some(([s]) => s !== '-') ? all.filter(([s]) => s !== '-') : all;
  const out = [];
  for (const [, t] of kept) {
    const l = t.trim();
    if (!out.length && (!l || l.startsWith('#!') || /^['"]use strict['"];?$/.test(l))) continue;
    // a banner (// ======) is no words
    if (/^(?:\/\/[/!]?|#|\/?\*+\/?)\s*[=\-*#~_]{3,}\s*$/.test(l)) continue;
    // a # comment has a space after it: a style sheet's #id and Rust's #[...] are code
    const m = /^(?:\/\/[/!]?|#(?=\s|$)|\/\*\*?|\*\/?|--|<!--|"""|''')\s?(.*?)(?:\*\/|-->|"""|''')?$/.exec(l);
    if (!m) break;
    if (m[1]) out.push(m[1]);
    else if (out.length) break;
  }
  // a bracket with a card number, a code name or a path in it is for the code's readers, not the owner's
  const first = out.join(' ').split(/(?<=[.;:!?])\s|\s—\s/)[0].replace(/\s*\([^()]*(?:#\d|\x60|\/|\.(?:[mc]?[jt]sx?|rs|py|go|css|html|json|md|sql|ya?ml)\b)[^()]*\)/g, '').replace(/\x60([^\x60]*)\x60/g, '$1').replace(/\s*\([^()]*$/, '').replace(/[.:;]$/, '').trim();
  return first.length <= 90 ? first : '';
}

const CSS = ':root{color-scheme:light dark;--bg:#fbfbfa;--panel:#fff;--line:#e3e2de;--text:#1f1f1d;--muted:#5f5e5a;--add:#009b7d;--chg:#c27400;--del:#6a4ce2;--aff:#8a8a8a;--addbg:#dcf4ee;--chgbg:#fbefdc;--delbg:#ece8fb;--addT:#0a6e58;--chgT:#8a5200;--delT:#5638c4;--bad:#dc3c3d;--badbg:#fbe4e4;--badT:#9b1c1c;--pick:#2563eb}' +
  '@media (prefers-color-scheme:dark){:root{--bg:#161615;--panel:#1f1f1e;--line:#353532;--text:#ecebe8;--muted:#a8a6a0;--add:#00a888;--del:#9887ef;--addbg:#00a88833;--chgbg:#c2740030;--delbg:#9887ef30;--addT:#5fd6b8;--chgT:#e8b066;--delT:#b9abf5;--badbg:#dc3c3d30;--badT:#f19a9a;--pick:#7aa2ff}}' +
  '*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}' +
  'header{padding:16px 20px 10px;border-bottom:1px solid var(--line)}h1{font-size:18px;margin:0 0 6px}h2{font-size:15px;margin:14px 0 6px}.quiet{color:var(--muted)}' +
  '.verdict{display:inline-block;font-weight:600;border-radius:6px;padding:1px 8px;margin-right:6px}.Fits{background:var(--addbg);color:var(--addT)}.Watch{background:var(--chgbg);color:var(--chgT)}' +
  '.plus{color:var(--addT)}.minus{color:var(--del)}.legend{margin-top:6px;font-size:12.5px}.legend span{margin-right:12px;white-space:nowrap}.legend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:4px;vertical-align:-1px}' +
  'ul.list,ol.list{margin:4px 0;padding-left:20px}.list li{margin:2px 0}a.jump{color:var(--pick);cursor:pointer;text-decoration:underline}' +
  'svg.diagram{max-width:none;height:auto}svg.diagram text{fill:var(--text);font-size:13px}svg.diagram text.small{fill:var(--muted);font-size:11.5px}svg.diagram .box{fill:var(--panel)}svg.diagram .tag{fill:var(--bg)}svg.diagram .node,svg.diagram .edge{color:var(--muted)}svg.diagram .head{fill:var(--muted)}' +
  'main.plan{padding:4px 20px 30px;max-width:1100px}figure{margin:12px 0;overflow-x:auto}code{font:12.5px ui-monospace,Consolas,monospace}';

/** A page: one HTML file, its own style and script, nothing loaded from anywhere (its policy tells the browser so too). */
export const shell = (title, css, body, script = '') => '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'">' +
  '<title>' + esc(title) + '</title><style>' + CSS + css + '</style></head><body>' + body + (script ? '<script>' + script + '</script>' : '') + '</body></html>\n';
const verdictHtml = (v) => (v ? '<span><span class="verdict ' + esc(v.word) + '">' + esc(v.word) + '</span>' + esc(v.text) + '</span>' : '');

/** The plan's picture as a page, in the change page's look: the plan's End state as the headline, the verdict, the way a
 * request goes, the app's parts with a dot per planned file, what to look at; the diagram and the files folded under it.
 * { topic, headline, verdict, line: [{ title, sub, st }], parts: [{ name, files: [{ title, st, fold }] }], untouched: [name],
 * looks: [{ pill, cls, text }], mermaid, inside: { title, mermaid }, files: [{ title, path, st }] } */
export function planPageHtml({ topic, headline = null, verdict = null, line = [], parts = [], untouched = [], looks = [], mermaid = null, inside = null, files = [] }) {
  const svg = (m) => diagramSvg(m) ?? '<pre>' + esc(m) + '</pre>';
  let h = '<main class="brief"><div class="eyebrow">' + esc(topic) + ' · the plan</div><h1>' + esc(headline ? cap(headline) : 'What ' + topic + ' changes') + '</h1>' +
    '<p class="from">From the plan, before anything is built</p>' +
    (verdict ? '<p class="say"><span class="pill ' + (verdict.word === 'Fits' ? 'new' : '') + '">' + esc(verdict.word) + '</span> ' + esc(cap(verdict.text)) + '</p>' : '');
  if (line.length > 1) h += '<h2>Where it goes</h2><div class="box lineBox"><ol class="line">' + line.map((s) => '<li><span class="s"><i class="dot ' + s.st + '"></i><b>' + esc(cap(s.title)) + '</b>' + (s.sub ? '<br><small class="quiet">' + esc(s.sub) + '</small>' : '') + '</span></li>').join('') + '</ol></div>';
  if (parts.length) {
    const room = Math.max(1, 7 - parts.length), named = untouched.length <= room ? untouched : untouched.slice(0, room - 1), rest = untouched.length - named.length;
    h += '<h2>How much of the app<span class="legend2"><i style="background:var(--chg)"></i>a changed file<i style="background:var(--add)"></i>a new file</span></h2><div class="parts">' +
      parts.map((p) => { const words = p.files.length <= 8, dot = (f) => '<a class="fd ' + f.st + (words ? ' w' : '') + '" title="' + esc(f.title) + '">' + (words ? esc(f.title) : '') + '</a>';
        const folds = [...new Set(p.files.map((f) => f.fold ?? ''))].sort((a, b) => (a === '' ? -1 : b === '' ? 1 : a < b ? -1 : 1));
        // a part opens by its folders (workflow/names.json): each folder's name over its files
        const body = folds.length > 1 || folds[0] ? folds.map((g) => '<div class="fold">' + (g ? '<small>' + esc(cap(g)) + '</small>' : '') + p.files.filter((f) => (f.fold ?? '') === g).map(dot).join('') + '</div>').join('') : p.files.map(dot).join('');
        return '<div class="part on"><b>' + esc(p.name) + '</b>' + body + '</div>'; }).join('') +
      named.map((n) => '<div class="part"><b>' + esc(n) + '</b><small>unchanged</small></div>').join('') + (rest ? '<div class="part"><b>' + rest + ' more parts</b><small>unchanged</small></div>' : '') + '</div>';
  }
  if (looks.length) h += '<h2 class="look">Worth checking</h2><div class="looks">' + looks.map((l) => '<a class="item"><span class="pill ' + (l.cls ?? '') + '">' + esc(l.pill) + '</span><span>' + esc(l.text) + '</span></a>').join('') + '</div>';
  if (mermaid) h += '<details class="more"><summary>The parts and the links between them</summary><figure>' + svg(mermaid) + '</figure>' + (inside ? '<h3>' + esc(inside.title) + '</h3><figure>' + svg(inside.mermaid) + '</figure>' : '') + '<p class="from">An arrow: that part needs the one it points to. Orange: changes. Green: new. Red: breaks one of the project\'s rules.</p></details>';
  if (files.length) h += '<details class="more"><summary>The files (' + files.length + ')</summary><ul class="files">' + files.map((f) => '<li><i class="fd ' + f.st + '"></i>' + esc(cap(f.title)) + ' <small>' + esc(f.path) + '</small></li>').join('') + '</ul></details>';
  return shell('Plan: ' + topic, BRIEF_CSS + CHANGE_CSS + 'details.more{margin-top:26px}details.more summary{cursor:pointer;color:var(--pick)}details.more figure{overflow-x:auto}ul.files{list-style:none;padding:0}ul.files li{padding:4px 0}ul.files small{color:var(--muted);margin-left:6px}i.fd{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:8px;background:var(--chg)}i.fd.new{background:var(--add)}i.fd.removed{background:transparent;border:2px solid var(--del)}p.say .pill{margin-right:4px}', h + '</main>');
}


/** The look the pages share (the change page's brief, the board page): one column, a plain headline, labels, rounded boxes. */
export const BRIEF_CSS = 'main.brief{max-width:1080px;margin:0 auto;padding:26px 24px 40px}.eyebrow{color:var(--muted);font-size:13px}main.brief h1{font-size:30px;line-height:1.2;margin:6px 0 4px}' +
  '.from{color:var(--muted);font-size:11.5px;margin:2px 0 0}.lede{font-size:15.5px;line-height:1.55;margin:8px 0 16px;max-width:64ch}.warn{color:var(--chgT);font-size:13px;margin:6px 0}main.brief h2{font-size:12.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin:30px 0 10px}' +
  '.box{border:1px solid var(--line);border-radius:12px;background:var(--panel);padding:16px 18px}.box.vWatch{border-color:var(--chg);background:#c2740014}.box .word{font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase}.box.vWatch .word{color:var(--chgT)}.box.vFits .word{color:var(--addT)}' +
  '.box .say{font-size:16px;margin:4px 0 8px}.chips{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.chip{border-radius:999px;padding:2px 10px;font-size:13px;border:1px solid var(--line)}.chip.on{background:var(--chg);border-color:var(--chg);color:#fff}' +
  '.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:14px}.card h3{margin:0 0 10px;font-size:17px;display:flex;justify-content:space-between;gap:8px}.card h3 small{color:var(--chgT);font-size:12px;font-weight:600}' +
  '.lbl{font-size:11px;font-weight:700;letter-spacing:.05em;color:var(--muted);margin-top:8px}.lbl.now{color:var(--addT)}.card p{margin:2px 0}' +
  'table.plan{width:100%;border-collapse:collapse}table.plan td{padding:10px 6px;border-top:1px solid var(--line);vertical-align:middle}table.plan td:first-child{white-space:nowrap;padding-right:18px}table.plan td.dots{white-space:normal;width:34%}table.plan td.words{color:var(--muted)}table.plan td.words.not{color:var(--chgT)}' +
  'a.dot{display:inline-block;width:16px;height:16px;border-radius:50%;margin:2px;background:var(--pick)}a.dot.not{background:var(--chg)}a.dot.none{background:var(--aff)}a.dot.removed{background:transparent;border:2.5px solid var(--del)}.key{float:right;font-size:12.5px;color:var(--muted);text-transform:none;letter-spacing:0}.key i{display:inline-block;width:10px;height:10px;border-radius:50%;margin:0 4px 0 12px}' +
  'footer.foot{display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;border-top:1px solid var(--line);margin-top:30px;padding-top:14px;color:var(--muted)}main.brief a{color:var(--pick)}.back{font-size:13px;color:var(--pick);margin-left:12px}';

// the change page's own blocks: the tiles, the line a request goes, the parts strip, what to look at; a step's rows and its chain
export const CHANGE_CSS = '.box.tryit{border-color:var(--pick)}.box.tryit .open{margin:0 0 8px}.box.tryit .open b{margin-right:6px}ol.try{margin:0;padding-left:22px}ol.try li{margin:6px 0}ol.try li span{margin-right:8px}ol.try li b{font-weight:600}ol.try li b::before{content:"→ ";color:var(--muted);font-weight:400}ol.try li.own{color:var(--muted)}' +
  'details.whyf{margin:8px 0 0;font-size:13px}details.whyf summary{cursor:pointer;color:var(--pick)}details.whyf p{margin:4px 0 0}' +
  '.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}.tile{border:1px solid var(--line);border-radius:12px;background:var(--panel);padding:14px 16px}' +
  '.tile h3{margin:0 0 8px;font-size:13px;color:var(--muted);font-weight:600}.tile h3 b{color:var(--chgT);font-weight:600}.tile .was{color:var(--muted);margin:0;font-size:13.5px}.tile .down{color:var(--muted);margin:4px 0}.tile .now{margin:0;font-size:15.5px;font-weight:650}' +
  '.lineBox{overflow-x:auto}ol.line{display:flex;list-style:none;margin:0;padding:4px 0 2px}ol.line li{flex:1 1 0;min-width:110px;text-align:center;position:relative;padding:0 6px}' +
  'ol.line li+li::before{content:"";position:absolute;top:9px;right:50%;width:100%;height:2px;background:var(--line);z-index:0}ol.line a,ol.line span.s{color:var(--text);text-decoration:none;display:block;position:relative;z-index:1}ol.line b{font-size:13.5px;font-weight:600}' +
  'i.dot{display:block;width:20px;height:20px;margin:0 auto 8px;border-radius:50%;border:2px solid var(--aff);background:var(--panel)}i.dot.changed{border-color:var(--chg);box-shadow:inset 0 0 0 3px var(--panel);background:var(--chg)}i.dot.new{border-color:var(--add);border-style:dashed;box-shadow:inset 0 0 0 3px var(--panel);background:var(--add)}i.dot.removed{border-color:var(--del)}' +
  '.parts{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px}.part{border:1px solid var(--line);border-radius:10px;padding:10px 14px;background:var(--panel)}.part.on{border-color:var(--chg);background:var(--chgbg)}.part b{display:block;font-size:14px;margin-bottom:6px}.part small{color:var(--muted)}.part small.not{color:var(--chgT);font-weight:600}' +
  'a.fd{display:inline-block;width:13px;height:13px;border-radius:50%;margin:0 5px 2px 0;background:var(--chg)}.part .fold{margin-top:6px}.part .fold small{display:block;font-weight:600;color:var(--text);font-size:12.5px}a.fd.w{display:block;width:auto;height:auto;border-radius:0;margin:3px 0;background:none;color:var(--text);font-size:13px;text-decoration:none}a.fd.w::before{content:"";display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:7px;background:var(--chg)}a.fd.w.new::before{background:var(--add)}a.fd.w.removed::before{background:transparent;border:2px solid var(--del)}a.fd.w.not{box-shadow:none}a.fd.w.not::before{box-shadow:0 0 0 1.5px var(--panel),0 0 0 3px var(--chgT)}a.fd.new{background:var(--add)}a.fd.removed{background:transparent;border:2.5px solid var(--del)}a.fd.not{box-shadow:0 0 0 1.5px var(--panel),0 0 0 3px var(--chgT)}.legend2{float:right;text-transform:none;letter-spacing:0;font-size:12.5px;color:var(--muted)}.legend2 i{display:inline-block;width:10px;height:10px;border-radius:50%;margin:0 4px 0 12px;vertical-align:-1px}' +
  'main.brief h2.look{color:var(--chgT)}.looks{border:1px solid var(--chg);border-radius:12px;background:var(--panel);overflow:hidden}.looks a.item{display:flex;align-items:center;gap:12px;padding:11px 16px;color:var(--text);text-decoration:none}.looks a.item+a.item{border-top:1px solid var(--line)}.looks .go{margin-left:auto;color:var(--muted)}' +
  'p.why{margin:-4px 0 14px;font-size:15px}p.why::before{content:"Why: ";color:var(--muted)}.pill.plan{background:var(--line);color:var(--text);margin-right:4px}.pill{flex:none;display:inline-block;border-radius:999px;padding:2px 10px;font-size:12px;font-weight:600;background:var(--chgbg);color:var(--chgT)}.pill.fault{background:var(--badbg);color:var(--badT)}.pill.test{background:var(--line);color:var(--text)}.pill.rule{background:var(--badbg);color:var(--badT)}.pill.new{background:var(--addbg);color:var(--addT)}' +
  '.tile.wide{grid-column:span 2}@media (max-width:560px){.tile.wide{grid-column:auto}}.tl{display:grid;grid-template-columns:1fr 1.2fr 1fr;align-items:center;row-gap:2px;margin:10px 0 4px}.tl .v{text-align:center;color:var(--text);font-size:18px}.tl .ticks{display:flex;gap:9px;border-bottom:1px solid var(--line);padding-bottom:2px}.tl .ticks i{width:2px;height:14px;background:var(--text)}.tl .pause{height:2px;background:var(--chgT);align-self:end;margin-bottom:2px}.tl .run{height:9px;border-radius:5px;background:var(--add)}.tlw{display:grid;grid-template-columns:1fr 1.2fr 1fr;font-size:12px;color:var(--muted)}.tlw span:nth-child(2){text-align:center}.tlw span:last-child{text-align:right}' +
  '.bars.sizes .bar{grid-template-columns:minmax(64px,110px) minmax(30px,1fr) 30px 128px}@media (max-width:560px){.bars.sizes .bar{grid-template-columns:minmax(64px,96px) minmax(30px,1fr) 30px}.bars.sizes .bar em{grid-column:1/-1;margin-top:-4px}}.bars.sizes .bar b{font-size:14px;text-align:right}.bars.sizes .bar em{font-style:normal;font-size:12px;color:var(--muted)}' +
  '.takes{display:grid;grid-template-columns:1fr auto 1fr;gap:8px;align-items:stretch;margin-top:8px}.takes .side{border:1px solid var(--line);border-radius:8px;padding:8px 10px}.takes .side small{color:var(--muted);display:block;margin-bottom:6px}.takes .arrow{align-self:center;color:var(--muted)}.chips{display:flex;flex-wrap:wrap;gap:6px}.chip{border:1px solid var(--line);border-radius:999px;padding:2px 10px;font-size:13px}.chip.new,.chip.moved{border:1.5px solid var(--add);font-weight:600}.chip.gone{text-decoration:line-through;color:var(--muted)}.chip.gone em{text-decoration:none;color:var(--muted)}.chip em{font-style:normal;font-weight:400;font-size:11.5px;color:var(--addT)}' +
  '.picks{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}.pick{flex:1 1 120px;border:1px solid var(--line);border-radius:8px;padding:8px 10px;display:flex;flex-direction:column;gap:2px}.pick b{font-size:15px;overflow-wrap:anywhere}.pick small{color:var(--muted)}.pick.fresh{border:1.5px solid var(--add)}.pick em{font-style:normal;font-size:11.5px;color:var(--addT);font-weight:600}' +
  'ul.stops{list-style:none;margin:0;padding:0}ul.stops li{padding:3px 0;color:var(--muted)}ul.stops li.fresh{color:var(--text);font-weight:600}ul.stops i{font-style:normal;color:var(--muted);margin-right:8px}ul.stops small{color:var(--addT);font-weight:400;margin-left:6px}' +
  '.batch{display:flex;flex-wrap:wrap;gap:3px;align-items:center;max-width:440px;margin-top:8px}.batch i{width:11px;height:11px;border-radius:2px;background:var(--add)}.batch i.o{background:none;border:1px solid var(--line);box-sizing:border-box}.batch b{color:var(--muted);font-weight:400;margin:0 3px}' +
  'svg.range{width:100%;max-width:420px;display:block;margin-top:6px}svg.range .ax{fill:none;stroke:var(--line)}svg.range .ln{fill:none;stroke:var(--add);stroke-width:2;stroke-linejoin:round;stroke-linecap:round}svg.range circle{fill:var(--add);stroke:var(--panel);stroke-width:2}svg.range text{fill:var(--text);font-size:11.5px;font-weight:600}svg.range text.q{fill:var(--muted);font-weight:400}' +
  'p.more{margin-top:26px}.fig .big{font-size:26px;font-weight:700;line-height:1.1}.fig .newtag{color:var(--addT);font-weight:600}.bars{display:grid;gap:6px}.bar{display:grid;grid-template-columns:46px 1fr auto;gap:8px;align-items:center}.bar small{color:var(--muted)}.bar .track{height:10px;border-radius:0 4px 4px 0;background:var(--line)}.bar .track i{display:block;height:100%;border-radius:0 4px 4px 0;background:var(--aff)}.bar.now .track i{background:var(--chg)}.bar b{font-size:14px}.bar.now b{font-size:16px}' +
  '.stops{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:18px}.stops a,.stops span{border-radius:999px;padding:3px 11px;font-size:13px;text-decoration:none;border:1px solid var(--line);color:var(--muted);background:var(--panel)}.stops .changed{border-color:var(--chg);background:var(--chgbg);color:var(--chgT)}.stops .new{border-color:var(--add);border-style:dashed;background:var(--addbg);color:var(--addT)}.stops .on{background:var(--chgT);border-color:var(--chgT);color:var(--panel);font-weight:600}.stops a.home{border:0;background:none;color:var(--pick);text-decoration:underline;padding-left:0}' +
  '.count{color:var(--muted);margin:0 0 18px}.rows{border:1px solid var(--line);border-radius:12px;background:var(--panel);overflow:hidden}.row{display:grid;grid-template-columns:28px 1fr 24px 1fr;gap:10px;align-items:center;padding:10px 16px}.row+.row{border-top:1px solid var(--line)}' +
  '.row.same{color:var(--muted);font-size:13.5px;padding:8px 16px}.row.same .t,.row.wide .t{grid-column:2/5}.row .n{width:24px;height:24px;border-radius:50%;background:var(--chgT);color:var(--panel);font-size:12px;font-weight:700;text-align:center;line-height:24px}.row.new .n{background:var(--addT)}' +
  '.row.changed{background:var(--chgbg)}.row.new{background:var(--addbg)}.row .was{color:var(--muted)}.row .arr{color:var(--muted);text-align:center}.row .now{font-weight:600}.row small{display:block;color:var(--muted);font-weight:400;font-size:12px}.row.gone .now{text-decoration:line-through;color:var(--delT)}' +
  'a.row.fault{background:var(--badbg);color:var(--badT);text-decoration:none}a.row.fault .t{grid-column:2/5;display:flex;gap:10px;align-items:center}.row .pill.fault{background:var(--panel)}' +
  '.chain{display:flex;align-items:center;gap:10px;overflow-x:auto}.chain .col{flex:1 1 0;min-width:150px}.chain .col>small{display:block;color:var(--muted);font-size:12px;font-weight:600;margin-bottom:4px}.chain .arr{color:var(--muted)}' +
  '.chain .nb{display:block;border:1.5px solid var(--line);border-radius:8px;padding:7px 11px;margin:4px 0;color:var(--text);text-decoration:none;font-size:13.5px}.chain .nb.changed{border-color:var(--chg);background:var(--chgbg)}.chain .nb.new{border-color:var(--add);border-style:dashed;background:var(--addbg)}.chain .nb.me{border:2px solid var(--text);font-weight:600}' +
  '.aside{border:1.5px dashed var(--line);border-radius:8px;padding:8px 12px;margin-top:8px}a.aside{display:block}a.aside,a.row{color:var(--pick);text-decoration:none}' +
  '.closer{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px}.pick{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin:8px 0}.pick>div{border:1.5px solid var(--line);border-radius:8px;padding:8px 12px}.pick>div:first-child{border-color:var(--add);background:var(--addbg)}.pick small{display:block;color:var(--muted)}.chip.mt.changed{background:var(--chgbg);border-color:var(--chg);font-weight:600}';

const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** A review finding for the owner: its first sentence without the file, the line or the tag the review puts in brackets,
 * and its pill: "No test" for a finding tagged (tests), else "Fault". */
export function findingWords(text) {
  const t = String(text ?? '');
  const tags = [...t.matchAll(/\(([a-z]+(?: [a-z]+)?)\)/g)].map((m) => m[1]);
  // a bracket with a path or a file name in it (src/a.ts:4, cache.ts) is the code's; an example in a bracket stays
  const first = t.replace(/\s*\([^()]*(?:\/|\b[a-z][\w-]*\.(?:[mc]?[jt]sx?|rs|py|go|css|html|json|md|sql|ya?ml|toml)\b)[^()]*\)/g, '').replace(/\s*\([a-z]+(?: [a-z]+)?\)/g, '')
    .split(/(?<=[.!?])\s+(?=[A-Z])/)[0].replace(/\s+([.,;:])/g, '$1').trim();
  return { text: cap(first), pill: tags.includes('tests') ? 'No test' : 'Fault' };
}

/** A file's name on the page: what the brief says an unplanned file is for (its Step's title, else its card's), its step's title
 * (the brief's, else its opening words), else its file name. */
const titleOf = (d, n) => (n.what || d.steps?.[n.id]?.title ? cap(n.what || d.steps[n.id].title) : n.path.slice(n.path.lastIndexOf('/') + 1));
const stOf = (n) => (n?.kind === 'added' ? 'new' : n?.kind === 'removed' ? 'removed' : n?.kind === 'changed' ? 'changed' : 'same');

/** The way a request goes: the brief's Path (its stops marked from their files), else the one read from the imports. */
function stopsOf(d) {
  const byId = new Map(d.nodes.map((n) => [n.id, n]));
  if (d.path?.length) return { by: 'brief', stops: d.path.map((s) => ({ title: s.title, id: s.id, st: s.id ? (s.added ? 'new' : s.removed ? 'removed' : 'changed') : 'same' })) };
  if (!d.way || d.way.length < 2) return null;
  return { by: 'code', stops: d.way.map((s) => ({ title: s.title, id: s.id, st: s.changed ? (s.id ? stOf(byId.get(s.id)) : 'changed') : 'same' })) };
}

/** What needs the owner's look, one line each: a file the plan did not name, a review finding, a broken rule, code that moved
 * and changed, and the verdict's other warnings. [{ pill, cls, text, href, id }] */
export function looksOf(d) {
  const app = d.nodes.filter((n) => n.app && n.kind !== 'affected'), byId = new Map(d.nodes.map((n) => [n.id, n]));
  const name = new Map(d.parts.map((p) => [p.part, p.name]));
  const out = [];
  const notIn = app.filter((n) => n.unplanned);
  // a few files one line each; many, one line per part
  if (notIn.length <= 4) for (const n of notIn) out.push({ pill: 'Not planned', cls: 'not', text: titleOf(d, n) + ' changed, but the plan did not mention it, so check why', href: '#step=' + encodeURIComponent(n.id), id: n.id });
  else for (const [p, ns] of notIn.reduce((m, n) => m.set(n.part, [...(m.get(n.part) ?? []), n]), new Map())) out.push({ pill: 'Not planned', cls: 'not', text: ns.length + ' files in ' + (name.get(p) ?? p) + ' changed, but the plan did not mention them, so check why', href: '#details=' + encodeURIComponent(ns[0].id), id: null });
  for (const f of d.findings) { const w = findingWords(f.text); out.push({ pill: w.pill, cls: w.pill === 'Fault' ? 'fault' : 'test', text: w.text, href: f.id ? '#details=' + encodeURIComponent(f.id) + (f.line ? '@' + f.line : '') : '#details', id: f.id ?? null }); }
  for (const l of d.links.filter((x) => x.bad)) out.push({ pill: 'Breaks a rule', cls: 'rule', text: cap(l.bad.why || l.bad.rule), href: '#details=' + encodeURIComponent(l.from), id: l.from });
  for (const n of d.nodes) for (const m of d.steps?.[n.id]?.moved ?? []) if (m.changed.length) out.push({ pill: 'Moved and changed', cls: 'not', text: cap(m.from) + ' moved to ' + titleOf(d, n) + ' and changed on the way, so check that was meant', href: '#step=' + encodeURIComponent(n.id), id: n.id });
  // the verdict's warnings no line above says already (a new link between parts, a new part, a file that changes often)
  const v = d.verdict;
  if (v?.word === 'Watch' && !/plan did not name|rule of the project forbids/.test(v.text)) {
    const often = /^the file (\S+) changed (\d+) times/i.exec(v.text), n = often && app.find((x) => x.path.endsWith('/' + often[1]) || x.path === often[1]);
    out.push(often ? { pill: 'Often changed', cls: 'not', text: (n ? titleOf(d, n) : 'One file') + ' has changed ' + often[2] + ' times in 3 months, so check it still does one job', href: n ? '#step=' + encodeURIComponent(n.id) : '#details', id: n?.id ?? null }
      : { pill: 'Watch', cls: 'not', text: cap(v.text), href: '#details', id: null });
  }
  return out;
}

/** A value the change moved, as a figure: two bars (before, now) for a number that moved, one big value for a new one, the
 * old one struck for a text or a yes/no. Every number is read from the code (lib/figures.mjs); the title is the project's name for it (workflow/names.json, or a
 * brief's Name: line, which goes there), so it is not marked as the builder's. */
export function figureHtml(f) {
  const num = typeof f.now === 'number' && (f.was === undefined || typeof f.was === 'number');
  let body;
  if (f.kind === 'size') {
    // how big it really is: a bar per kind of file, as long as its count; app code in the change's colour, the rest grey
    const top = Math.max(...f.groups.map((g) => g.files));
    body = '<div class="bars sizes">' + f.groups.map((g) => '<div class="bar' + (g.k === 'app' ? ' now' : '') + '"><small>' + esc(g.label) + '</small><span class="track"><i style="width:' + Math.max(2, Math.round((g.files / top) * 100)) + '%"></i></span><b>' + g.files + '</b><em>' +
      (g.binary === g.files ? 'not text' : g.lines + (g.lines === 1 ? ' line' : ' lines') + (g.binary ? ', ' + g.binary + ' not text' : '')) + '</em></div>').join('') + '</div>';
  } else if (f.kind === 'takes') {
    // who it takes: its two answers side by side, each with its cases; a case added or moved marked, one taken out struck
    const side = (k) => '<div class="side"><small>' + (k === f.otherwise ? (k === 'yes' ? 'Yes, otherwise' : 'No, otherwise') : (k === 'yes' ? 'Yes when' : 'No when')) + '</small><div class="chips">' +
      (f.sides[k] ?? []).map((c) => '<span class="chip ' + c.st + '">' + esc(c.t) + (c.st === 'new' ? ' <em>new</em>' : c.st === 'moved' ? ' <em>moved here</em>' : c.st === 'gone' ? ' <em>taken out</em>' : '') + '</span>').join('') + '</div></div>';
    const ruled = f.otherwise === 'yes' ? 'no' : 'yes';
    body = '<div class="takes">' + side(ruled) + '<div class="arrow">→</div>' + side(f.otherwise) + '</div>';
  } else if (f.kind === 'picks') {
    // which one it picks: a box per outcome, side by side, when each is picked under it; a new one marked
    // (all new: the whole choice is new, no mark on each)
    const mark = (o) => o.fresh && !f.options.every((x) => x.fresh);
    body = '<div class="picks">' + f.options.map((o) => '<div class="pick' + (mark(o) ? ' fresh' : '') + '"><b>' + esc(o.v) + '</b><small>' + (o.when ? 'when ' + esc(o.when) : 'otherwise') + '</small>' + (mark(o) ? '<em>new</em>' : '') + '</div>').join('') + '</div>';
  } else if (f.kind === 'stops') {
    // where it now does nothing: each case with a cross, the new ones marked
    body = '<p class="quiet" style="margin:6px 0 4px;font-size:12.5px">It does nothing when</p><ul class="stops">' + f.stops.map((s) => '<li' + (s.fresh ? ' class="fresh"' : '') + '><i>✕</i>' + esc(s.t) + (s.fresh ? ' <small>new</small>' : '') + '</li>').join('') + '</ul>';
  } else if (f.kind === 'range') {
    // the floor, the slope and the cap as a line: the value against its input, the bends where the floor and the cap begin
    const x1 = f.min / f.k, x2 = f.max / f.k, end = x2 * 1.35, X = (x) => 58 + (x / end) * 250, Y = (y) => 92 - (y / f.max) * 70;
    const say = (v) => esc(sayValue(v, f.unit)), sx = (x) => esc(sayValue(Math.round(x * 10) / 10, f.inUnit));
    body = '<svg class="range" viewBox="0 0 320 134" role="img" aria-label="' + say(f.min) + ' up to ' + say(f.max) + '"><path class="ax" d="M58 16V96H312"/><path class="ln" d="M58 ' + Y(f.min) + 'H' + X(x1) + 'L' + X(x2) + ' ' + Y(f.max) + 'H312"/>' +
      '<circle cx="' + X(x1) + '" cy="' + Y(f.min) + '" r="4.5"/><circle cx="' + X(x2) + '" cy="' + Y(f.max) + '" r="4.5"/>' +
      '<text x="52" y="' + (Y(f.min) + 4) + '" text-anchor="end">' + say(f.min) + '</text><text x="52" y="' + (Y(f.max) + 4) + '" text-anchor="end">' + say(f.max) + '</text>' +
      '<text x="' + X(x1) + '" y="112" text-anchor="middle">' + sx(x1) + '</text><text x="' + X(x2) + '" y="112" text-anchor="middle">' + sx(x2) + '</text><text x="312" y="130" text-anchor="end" class="q">' + esc(f.inputWords) + '</text></svg>' +
      (f.was ? '<p class="quiet" style="margin:2px 0 0;font-size:12px">was ' + esc(sayValue(f.was.min, f.unit)) + ' up to ' + esc(sayValue(f.was.max, f.unit)) + '</p>' : '');
  } else if (f.shape?.kind === 'batch') {
    // a batch, as squares: one piece filled, the next one outlined (at most 48 drawn)
    const n = Number(f.now), drawn = Math.min(n, 48), sq = (c, k) => Array.from({ length: k }, () => '<i' + c + '></i>').join('');
    body = '<div class="batch">' + sq('', drawn) + '<b>' + (n > drawn ? '…' : '') + '</b>' + sq(' class="o"', Math.min(drawn, 12)) + '<b>…</b></div>' +
      '<p class="quiet" style="margin:4px 0 0;font-size:12px"><b style="color:var(--text)">' + esc(sayValue(f.now, f.unit)) + ' at a time</b>' + (f.was === undefined ? ' · new' : ', was ' + esc(sayValue(f.was, f.unit))) + '</p>';
  } else if (f.shape?.kind === 'wait') {
    // a wait, as a line: what starts it, the pause, then what runs (the last change, when each change starts it over)
    body = '<div class="tl"><span></span><b class="v">' + esc(sayValue(f.now, f.unit)) + '</b><span></span><span class="ticks">' + (f.shape.again ? '<i></i><i></i><i></i><i></i><i></i>' : '<i></i>') + '</span><span class="pause"></span><span class="run"></span></div>' +
      '<div class="tlw"><span>' + (f.shape.again ? 'each change' : 'it starts') + '</span><span>' + (f.was === undefined ? 'wait' : 'wait, was ' + esc(sayValue(f.was, f.unit))) + '</span><span>then it runs</span></div>';
  } else if (f.was === undefined) body = '<div class="big">' + esc(sayValue(f.now, f.unit)) + '</div><small class="newtag">new</small>';
  else if (num) {
    const top = Math.max(Math.abs(f.was), Math.abs(f.now)) || 1, w = (v) => Math.max(2, Math.round((Math.abs(v) / top) * 100));
    body = '<div class="bars">' + [['before', f.was, ''], ['now', f.now, ' now']].map(([l, v, c]) => '<div class="bar' + c + '"><small>' + l + '</small><span class="track"><i style="width:' + w(v) + '%"></i></span><b>' + esc(sayValue(v, f.unit)) + '</b></div>').join('') + '</div>';
  } else body = '<p class="was"><s>' + esc(sayValue(f.was, f.unit)) + '</s></p><div class="down">↓</div><p class="now">' + esc(sayValue(f.now, f.unit)) + '</p>';
  return '<section class="tile fig' + (f.shape || ['range', 'picks', 'takes', 'size'].includes(f.kind) ? ' wide' : '') + '"><h3>' + esc(f.title) + '</h3>' + body +
    // why it changed: the builder's words, behind a click
    (f.why ? '<details class="whyf"><summary>Why it changed, in the agent\'s words</summary><p>' + esc(f.why) + '</p></details>' : '') + '</section>';
}

/** Try it, before saying done: where to open it, the builder's Try: steps with what should appear (three at most; the hand-over
 * message gives the same), and the owner's own values last; none written: said. */
function tryHtml(b) {
  const steps = b.tries ?? [];
  const open = b.open ? (/^https?:\/\//i.test(b.open) ? '<a href="' + esc(b.open) + '" target="_blank" rel="noopener">' + esc(b.open) + '</a>' : '<code>' + esc(b.open) + '</code>') : '';
  let h = '<h2>Try it</h2><div class="box tryit">' + (open ? '<p class="open"><b>Open</b> ' + open + '</p>' : '');
  // no steps: the opening paragraph says so; only where to open it, if the agent said
  if (!steps.length) return open ? h + '</div>' : '';
  return h + '<ol class="try">' + steps.map((s) => '<li><span>' + esc(cap(s.do)) + '</span>' + (s.see ? ' <b>' + esc(cap(s.see)) + '</b>' : '') + '</li>').join('') +
    '<li class="own"><span>Then try it with your own values</span> <b>Does it do what you expect?</b></li></ol><p class="from">Steps written by the agent that built it</p></div>';
}

/** A list said as people say it: "a", "a and b", "a, b and c". */
const said = (xs) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs.at(-1));

/** The opening paragraph under the headline, in whole sentences made from what the page shows: where in the app the change
 * sits, whether anything needs a look, whether there are steps to try, and where the words on the page come from. It
 * repeats no figure: those follow it. */
export function ledeOf({ touched = [], still = 0, looks = 0, tries = 0, wrote = true, from = null, stale = false }) {
  const out = [];
  // mid-sentence only a leading "The", "A" or "Our" starts small ("the app's rules"); any other name keeps its capital
  const low = (t) => t.replace(/^(The|A|An|Our|Your) /, (w) => w.toLowerCase());
  if (touched.length) out.push('This change touches ' + said(touched.map(low)) + (still ? ', and leaves the other ' + (still === 1 ? 'part' : still + ' parts') + ' of the app as ' + (still === 1 ? 'it was' : 'they were') : '') + '.');
  out.push(!looks ? 'Nothing in it needs a special look.' : (looks === 1 ? 'One thing is worth checking' : looks + ' things are worth checking') + ', at the bottom of the page.');
  if (!tries) out.push('There are no steps to try yet, so ask the agent for two or three before you call it done.');
  if (!wrote) out.push('The agent wrote no summary, so this page was put together from ' + (from === 'card' ? 'the card and the code' : from === 'plan' ? 'the plan and the code' : 'the code alone') + '.');
  else if (stale) out.push('The agent wrote its summary before its last change, so parts of it may be out of date.');
  if (wrote && from === 'card') out.push('The headline is the card\'s title.');
  return out.join(' ');
}

/** The brief, the page's first level, in this order and nothing else: the headline and its opening paragraph, how to try it,
 * what is different, where a request goes, where in the app, what is worth a look, and the way to every file and the code
 * (#details). Every figure is drawn from the code; the builder's own cards and steps are said to be theirs. */
function briefHtml(d) {
  const b = d.brief ?? { headline: null, from: null, cards: [], names: [] };
  const name = new Map(d.parts.map((p) => [p.part, p.name]));
  const app = d.nodes.filter((n) => n.app && n.kind !== 'affected');
  const from = (t) => (t ? '<p class="from">' + t + '</p>' : '');
  // where in the app: its parts, the touched ones first
  const listed = d.appPartNames ?? d.parts.filter((p) => d.nodes.some((n) => n.part === p.part && (n.app || n.kind === 'affected')));
  const order = [...d.parts.filter((p) => listed.some((x) => x.part === p.part)), ...listed.filter((x) => !d.parts.some((p) => p.part === x.part))];
  const touched = order.filter((p) => app.some((n) => n.part === p.part)), still = order.filter((p) => !touched.includes(p));
  // parts of the change only outside the listed ones (a file under the roots the gate does not read) still show
  for (const p of new Set(app.map((n) => n.part))) if (!touched.some((x) => x.part === p)) touched.push({ part: p, name: name.get(p) ?? p });
  const looks = looksOf(d);
  const lede = ledeOf({ touched: touched.map((p) => p.name), still: still.length, looks: looks.length, tries: (b.tries ?? []).length, wrote: !!b.wrote, from: b.from, stale: b.stale });
  let h = '<main class="brief" id="brief"><div class="eyebrow">' + esc(d.topic) + '</div>' +
    '<h1>' + esc(b.headline ? cap(b.headline) : 'What ' + d.topic + ' changes') + '</h1>' +
    '<p class="lede">' + esc(lede) + '</p>' +
    (b.names.length ? '<p class="warn">Some of the agent\'s lines use names from the code (' + esc(b.names.join(', ')) + '): ask for them in plain words.</p>' : '');
  h += tryHtml(b);
  // what is different: the figures, then the builder's cards as tiles, Before small over Now (no sentences from the plan)
  const isNot = (c) => c.files.some((f) => app.some((n) => n.unplanned && (n.path === f || n.path.endsWith('/' + f))));
  // at most six figures, then how big it really is
  const figs = [...(d.figures ?? []).slice(0, 6), ...(d.size ? [d.size] : [])];
  // one line under the tiles says where they come from, instead of a stamp on each
  const source = (figs.length ? 'Every number here was read from the code.' : '') + (b.cards.length ? (figs.length ? ' The tiles without a figure are' : 'These tiles are') + ' the agent\'s own words' + (b.stale ? ', written before its last change.' : '.') : '');
  if (figs.length || b.cards.length) h += '<h2>What is different</h2><div class="tiles">' + figs.map(figureHtml).join('') + b.cards.map((c) => '<section class="tile"><h3>' + esc(c.title) + (isNot(c) ? ' <b>· not planned</b>' : '') + '</h3>' +
    (c.before ? '<p class="was">' + esc(c.before) + '</p><div class="down">↓</div>' : '') + (c.now ? '<p class="now">' + esc(c.now) + '</p>' : '') + '</section>').join('') + '</div>' + from(source.trim());
  // where it goes: a line with a dot per stop, orange changed, green new, grey as before
  const way = stopsOf(d);
  if (way) h += '<h2>Where it goes</h2><div class="box lineBox"><ol class="line">' + way.stops.map((s) => '<li>' + (s.id ? '<a href="#step=' + encodeURIComponent(s.id) + '">' : '<span class="s">') +
    '<i class="dot ' + s.st + '"></i><b>' + esc(cap(s.title)) + '</b>' + (s.id ? '</a>' : '</span>') + '</li>').join('') + '</ol>' +
    from(way.by === 'brief' ? 'The stops are named by the agent; their colours come from the code.' : 'Read from the code.') + '</div>';
  // where in the app: its parts, the touched ones filled with a dot per file; the rest unchanged
  if (touched.length) {
    // a touched part opens by its folders (workflow/names.json), each changed file by its name; many files: a dot each
    const own = d.names ?? {}, said = (n) => own[n.path] || titleOf(d, n);
    const dot = (n, words) => '<a class="fd ' + stOf(n) + (n.unplanned ? ' not' : '') + (words ? ' w' : '') + '" href="#step=' + encodeURIComponent(n.id) + '" title="' + esc(said(n)) + (n.unplanned ? ' (not planned)' : '') + '">' + (words ? esc(cap(said(n))) : '') + '</a>';
    const box = (p) => { const ns = app.filter((n) => n.part === p.part), not = ns.filter((n) => n.unplanned).length, words = ns.length <= 8;
      // a file's folder below the part, by the nearest name over it (the files under one name are one group)
      const folderOf = (n) => { const dir = n.path.slice(0, Math.max(0, n.path.lastIndexOf('/'))); if (dir.length <= p.part.length || p.part === '.') return ''; for (let k = dir; k.length > p.part.length; k = k.slice(0, k.lastIndexOf('/'))) if (own[k]) return own[k]; return dir.slice(dir.lastIndexOf('/') + 1); };
      const groups = [...new Set(ns.map(folderOf))].sort((a, b) => (a === '' ? -1 : b === '' ? 1 : a < b ? -1 : 1));
      const body = groups.length > 1 || groups[0] ? groups.map((g) => '<div class="fold">' + (g ? '<small>' + esc(cap(g)) + '</small>' : '') + ns.filter((n) => folderOf(n) === g).map((n) => dot(n, words)).join('') + '</div>').join('') : ns.map((n) => dot(n, words)).join('');
      return '<div class="part on"><b>' + esc(p.name) + '</b>' + body + (not ? '<br><small class="not">' + not + ' not planned</small>' : '') + '</div>'; };
    // many unchanged parts: named up to the row's end, the rest counted
    const room = Math.max(1, 7 - touched.length), named = still.length <= room ? still : still.slice(0, room - 1), rest = still.length - named.length;
    h += '<h2>Where in the app<span class="legend2"><i style="background:var(--chg)"></i>a changed file<i style="background:var(--add)"></i>a new file' + (app.some((n) => n.unplanned) ? '<i style="box-shadow:0 0 0 2px var(--chgT)"></i>not planned' : '') + '</span></h2><div class="parts">' +
      touched.map(box).join('') + named.map((p) => '<div class="part"><b>' + esc(p.name) + '</b><small>unchanged</small></div>').join('') +
      (rest ? '<div class="part"><b>' + rest + ' more ' + (rest === 1 ? 'part' : 'parts') + '</b><small>unchanged</small></div>' : '') + '</div>';
  }
  // worth a look: one line each; nothing to look at, no block
  if (looks.length) h += '<h2 class="look">Worth checking</h2><div class="looks">' + looks.map((x) => '<a class="item" href="' + x.href + '"><span class="pill ' + x.cls + '">' + esc(x.pill) + '</span><span>' + esc(x.text) + '</span><span class="go">›</span></a>').join('') + '</div>';
  return h + '<p class="more"><a href="#details">Files and code</a></p></main>';
}

const PAGE_CSS = 'header.fc{padding:14px 20px 10px;border-bottom:1px solid var(--line)}.fcTop{display:flex;align-items:center;gap:18px}.fcTop h1{margin:0;font-size:20px}.fcTop a.home{color:var(--pick)}.tabs{margin-left:auto;display:flex}' +
  '.tabs button{font:inherit;font-weight:600;border:1px solid var(--line);background:var(--panel);color:var(--text);padding:6px 14px;cursor:pointer}.tabs button:first-child{border-radius:8px 0 0 8px}.tabs button:last-child{border-radius:0 8px 8px 0}.tabs button.on{background:var(--chgT);border-color:var(--chgT);color:var(--panel)}' +
  '.col .k{font-size:11.5px;color:var(--muted)}#outside{margin-top:18px;position:relative;z-index:1}#outside summary{cursor:pointer;color:var(--text)}.orow{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.orow .node{width:200px}tr.fnote td{background:var(--badbg);color:var(--badT);font-family:system-ui,sans-serif;padding:6px 12px;border:1px solid var(--bad)}' +
  '.wrap{display:grid;grid-template-columns:minmax(320px,1.2fr) minmax(380px,1fr);height:calc(100vh - var(--head,120px))}@media (max-width:900px){.wrap{grid-template-columns:1fr;height:auto}}' +
  '#graph{position:relative;overflow:auto;padding:14px;border-right:1px solid var(--line)}#cols{display:flex;gap:44px;align-items:flex-start;position:relative;z-index:1;width:max-content}' +
  '.col{width:180px}.col h3{font-size:13px;margin:0}.col .path{font-size:11.5px;color:var(--muted);margin-bottom:6px;overflow-wrap:anywhere}' +
  '.node{display:block;width:100%;text-align:left;margin:0 0 7px;padding:5px 8px;border-radius:6px;border:1.5px solid var(--aff);background:var(--panel);color:var(--text);font:inherit;cursor:pointer;position:relative}' +
  '.node .name{display:block;font-weight:600;font-size:13px;overflow-wrap:anywhere}.node .sub{display:block;font-size:11.5px;color:var(--muted);font-family:ui-monospace,Consolas,monospace}' +
  '.node.added{border-color:var(--add);background:var(--addbg)}.node.changed{border-color:var(--chg);background:var(--chgbg)}.node.removed{border-color:var(--del);background:var(--delbg)}.node.removed .name{text-decoration:line-through}.node.affected{border-style:dashed;color:var(--muted)}' +
  '.node.picked{outline:2.5px solid var(--pick);outline-offset:1px}.node .pin{position:absolute;top:-8px;right:-6px;background:var(--bad);color:#fff;border-radius:9px;font-size:11px;padding:0 6px;font-weight:700}' +
  '.hide{display:none!important}#wires{position:absolute;left:0;top:0;pointer-events:none;z-index:0}#wires path{fill:none;stroke:var(--aff);stroke-width:1.4;opacity:.75}#wires path.bad{stroke:var(--bad);stroke-width:3;opacity:1;pointer-events:stroke}' +
  '#diff{overflow:auto;background:var(--panel)}#diff .bar{position:sticky;top:0;background:var(--panel);border-bottom:1px solid var(--line);padding:10px 14px;z-index:2}#diff .bar h2{margin:0 0 4px;font-size:14px;overflow-wrap:anywhere}' +
  '.modes{margin-top:6px}.modes button{font:inherit;font-size:12.5px;border:1px solid var(--line);background:var(--bg);color:var(--text);padding:2px 10px;cursor:pointer}.modes button.on{background:var(--pick);color:#fff;border-color:var(--pick)}.modes button:first-child{border-radius:5px 0 0 5px}.modes button:last-child{border-radius:0 5px 5px 0}' +
  '.note{margin:4px 0;font-size:13px}.note.bad{color:var(--badT)}' +
  'table.code{border-collapse:collapse;width:100%;font:12.5px/1.5 ui-monospace,Consolas,monospace;tab-size:4}table.code td{padding:0 8px;vertical-align:top;white-space:pre-wrap;word-break:break-all}table.code td.n{color:var(--muted);text-align:right;user-select:none;width:1%;white-space:nowrap}' +
  'td.t.add{background:var(--addbg)}td.t.del{background:var(--delbg)}tr.mark td{background:var(--badbg)}td.t.add::before{content:"+ ";color:var(--addT)}td.t.del::before{content:"- ";color:var(--delT)}' +
  'tr.gap td{background:var(--bg);color:var(--pick);cursor:pointer;text-align:center;font-family:system-ui,sans-serif}.empty{padding:30px;color:var(--muted)}';

/**
 * The change page. data: { topic, verdict, totals: { files, added, removed }, skipped, parts: [{ part, name }] in drawing order,
 *   appPartNames: [{ part, name }] (every part of the app, for the parts strip), nodes: [{ id, path, part, kind:
 *   'added'|'changed'|'removed'|'affected', added, removed, unplanned, lines: [[sign, text]] | null }], links: [{ from, to,
 *   bad: { rule, why } | null }] (node ids), findings: [{ n, text, id, line }] (id: the node it is pinned to) }.
 * A file's text goes in as data and is shown as text, never as markup.
 */
export function changePageHtml(data) {
  const d = { ...data, nodes: (data.nodes ?? []).map((n) => (n.app && n.unplanned && n.what == null ? { ...n, what: openingWords(n.lines) } : n)), links: data.links ?? [], findings: data.findings ?? [], parts: data.parts ?? [] };
  // what the page's script shows besides the code: the lines to look at, the way a request goes, each file's plain title
  d.findings = d.findings.map((f) => { const w = findingWords(f.text); return { ...f, say: w.text, pill: w.pill }; });
  d.view = { figs: (d.figures ?? []).map((f) => ({ id: f.id, html: figureHtml(f) })), looks: looksOf(d), line: stopsOf(d), titles: Object.fromEntries(d.nodes.map((n) => [n.id, titleOf(d, n)])) };
  const t = d.totals ?? { files: 0, added: 0, removed: 0 };
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  // findings pinned to no file have no line to sit at: said under the title
  const loose = d.findings.filter((f) => !f.id).map((f) => findingWords(f.text));
  const head = '<header class="fc"><div class="fcTop"><a class="home" href="#">← The brief</a><h1>Files and code</h1><span class="tabs"><button id="tabLook"></button><button id="tabAll"></button></span></div>' +
    '<div class="legend quiet"><span><i style="background:var(--add)"></i>new</span><span><i style="background:var(--chg)"></i>changed</span><span><i style="background:var(--del)"></i>removed</span><span><i style="background:var(--aff)"></i>not changed, uses a changed file</span><span>arrow: uses</span><span style="color:var(--badT)">red arrow: breaks a rule</span>' +
    '<span>' + plural(t.files, 'file') + ' · <b class="plus">+' + t.added + '</b> <b class="minus">−' + t.removed + '</b>' + (d.skipped ? ' (' + plural(d.skipped, 'binary or generated file') + ' left out)' : '') + '</span></div>' +
    loose.map((w) => '<p class="note"><span class="pill ' + (w.pill === 'Fault' ? 'fault' : 'test') + '">' + esc(w.pill) + '</span> ' + esc(w.text) + '</p>').join('') + '</header>';
  const body = briefHtml(d) + '<main class="brief hide" id="step"></main><div id="details" class="hide">' + head + '<div class="wrap"><div id="graph"><svg id="wires"></svg><div id="cols"></div><div id="outside"></div></div><div id="diff"><div class="empty">Click a file to see its before and after.</div></div></div></div>' +
    '<script type="application/json" id="data">' + json(d) + '</script>';
  return shell('Change: ' + d.topic, BRIEF_CSS + CHANGE_CSS + PAGE_CSS, body, '(' + client.toString() + ')(JSON.parse(document.getElementById("data").textContent));');
}

/* The page's own script, run in the browser: a step page when one is asked for, and Files and code: the columns and the arrows,
 * a file's diff only when the file is clicked, so a big change stays quick (nothing of a diff is built before it is asked for). */
function client(D) {
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const byId = new Map(D.nodes.map((n) => [n.id, n]));
  const V = D.view, title = (id) => V.titles[id] || '';
  const pins = new Map();
  D.findings.forEach((f) => { if (f.id) pins.set(f.id, (pins.get(f.id) || 0) + 1); });
  const badOf = (id) => D.links.filter((l) => l.bad && (l.from === id || l.to === id));
  // what needs a look: a red link, a removed file, a file the plan did not name, a finding
  const looks = (n) => n.kind === 'removed' || n.unplanned || badOf(n.id).length > 0 || pins.has(n.id);
  // outside the app (tests, docs, the package list): one folded line under the columns
  const outside = (n) => !n.app && n.kind !== 'affected';
  const graph = document.getElementById('graph'), cols = document.getElementById('cols'), wires = document.getElementById('wires'), diff = document.getElementById('diff'), out = document.getElementById('outside');
  const boxes = new Map();
  let mode = 'unified', picked = null, only = false;
  const box = (n) => {
    const b = el('button', 'node ' + n.kind);
    const file = n.path.slice(n.path.lastIndexOf('/') + 1), named = title(n.id);
    b.append(el('span', 'name', named || file));
    b.append(el('span', 'sub', (named && named !== file ? file + ' · ' : '') + (n.kind === 'affected' ? 'not changed' : { removed: 'removed', added: 'new', changed: 'changed' }[n.kind]) + (n.unplanned ? ' · not planned' : '')));
    if (pins.has(n.id)) b.append(el('span', 'pin', String(pins.get(n.id))));
    b.title = n.path;
    b.onclick = () => pick(n.id);
    boxes.set(n.id, b);
    return b;
  };
  let k = 0;
  for (const p of D.parts) {
    const ns = D.nodes.filter((x) => x.part === p.part && !outside(x));
    if (!ns.length) continue;
    const col = el('section', 'col');
    col.append(el('div', 'k', String(++k)), el('h3', null, p.name));
    for (const n of ns) col.append(box(n));
    cols.append(col);
  }
  const rest = D.nodes.filter(outside);
  if (rest.length) {
    const det = el('details', 'outside'), sum = el('summary', null, 'Outside the app: ' + rest.length + (rest.length === 1 ? ' file' : ' files'));
    const row = el('div', 'orow'); for (const n of rest) row.append(box(n));
    det.append(sum, row); det.ontoggle = () => draw(); out.append(det);
  }
  const lookN = D.nodes.filter(looks).length, allN = D.nodes.filter((n) => n.kind !== 'affected').length;
  const tabLook = document.getElementById('tabLook'), tabAll = document.getElementById('tabAll');
  tabLook.textContent = 'Needs a look · ' + lookN; tabAll.textContent = 'Everything · ' + allN;
  const NS = 'http://www.w3.org/2000/svg';
  const svgEl = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  // arrows only between parts: a link inside one part is listed in the file's panel
  const between = (l) => byId.get(l.from).part !== byId.get(l.to).part && !outside(byId.get(l.from)) && !outside(byId.get(l.to));
  function draw() {
    wires.setAttribute('width', String(cols.scrollWidth + 60));
    wires.setAttribute('height', String(cols.scrollHeight + 40));
    wires.replaceChildren();
    const defs = svgEl('defs', {});
    for (const [id, color] of [['h', 'var(--aff)'], ['hb', 'var(--bad)']]) {
      const m = svgEl('marker', { id, viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse' });
      m.append(svgEl('path', { d: 'M0,0 L10,5 L0,10 z', style: 'fill:' + color + ';stroke:none' }));
      defs.append(m);
    }
    wires.append(defs);
    const g = graph.getBoundingClientRect();
    const at = (b) => { const r = b.getBoundingClientRect(); return { l: r.left - g.left + graph.scrollLeft, r: r.right - g.left + graph.scrollLeft, y: r.top - g.top + graph.scrollTop + r.height / 2 }; };
    for (const l of D.links.filter(between)) {
      const a = boxes.get(l.from), b = boxes.get(l.to);
      if (!a || !b || a.classList.contains('hide') || b.classList.contains('hide')) continue;
      const p = at(a), q = at(b);
      let d;
      if (q.l > p.l) { const m = (p.r + q.l) / 2; d = 'M' + p.r + ',' + p.y + ' C' + m + ',' + p.y + ' ' + m + ',' + q.y + ' ' + q.l + ',' + q.y; }
      else { const m = (p.l + q.r) / 2; d = 'M' + p.l + ',' + p.y + ' C' + m + ',' + p.y + ' ' + m + ',' + q.y + ' ' + q.r + ',' + q.y; }
      const path = svgEl('path', { d, 'marker-end': 'url(#' + (l.bad ? 'hb' : 'h') + ')' });
      if (l.bad) { path.setAttribute('class', 'bad'); const t = svgEl('title', {}); t.textContent = 'Breaks a rule: ' + (l.bad.why || l.bad.rule); path.append(t); }
      wires.append(path);
    }
  }
  function filter() {
    tabLook.classList.toggle('on', only); tabAll.classList.toggle('on', !only);
    for (const n of D.nodes) boxes.get(n.id).classList.toggle('hide', only && !looks(n));
    for (const c of cols.children) c.classList.toggle('hide', !c.querySelector('.node:not(.hide)'));
    out.classList.toggle('hide', !out.querySelector('.node:not(.hide)'));
    draw();
  }
  tabLook.onclick = () => { only = true; filter(); };
  tabAll.onclick = () => { only = false; filter(); };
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
  // a review finding as a red note under its line
  const faultRow = (f, span) => { const tr = el('tr', 'fnote'), td = el('td', null); td.colSpan = span; td.append(el('b', null, 'Review: '), document.createTextNode(f.text)); tr.append(td); return tr; };
  function show(n, line) {
    diff.replaceChildren();
    const bar = el('div', 'bar');
    bar.append(el('h2', null, title(n.id) || n.path), el('code', 'quiet', n.path));
    const kind = { added: 'New file', changed: 'Changed', removed: 'Removed', affected: 'Not changed: it uses a file this change touches' }[n.kind];
    bar.append(el('div', 'quiet', kind + (n.kind === 'affected' ? '' : ' · +' + n.added + ' −' + n.removed) + (n.unplanned ? ' · the plan did not name it' : '')));
    for (const l of badOf(n.id)) bar.append(el('div', 'note bad', 'Breaks a rule: ' + byId.get(l.from).path + ' uses ' + byId.get(l.to).path + (l.bad.why ? ': ' + l.bad.why : ' (' + l.bad.rule + ')')));
    // its links inside its own part: listed, not drawn
    const uses = D.links.filter((l) => l.from === n.id && !between(l)).map((l) => title(l.to) || byId.get(l.to).path), usedBy = D.links.filter((l) => l.to === n.id && !between(l)).map((l) => title(l.from) || byId.get(l.from).path);
    if (uses.length) bar.append(el('div', 'note', 'Uses, in the same part: ' + uses.join(', ')));
    if (usedBy.length) bar.append(el('div', 'note', 'Used by, in the same part: ' + usedBy.join(', ')));
    const mine = D.findings.filter((x) => x.id === n.id);
    if (n.lines && n.lines.length) {
      const modes = el('div', 'modes');
      for (const [m, label] of [['unified', 'Unified'], ['split', 'Side by side']]) { const b = el('button', m === mode ? 'on' : '', label); b.onclick = () => { mode = m; show(n, line); }; modes.append(b); }
      bar.append(modes);
    }
    diff.append(bar);
    if (!n.lines || !n.lines.length) { for (const f of mine) bar.append(el('div', 'note bad', 'Review: ' + f.text)); diff.append(el('div', 'empty', n.kind === 'affected' ? 'This file did not change. It is here because it uses a file that did.' : 'No lines to show.')); return; }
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
    const rowAt = (ln) => table.querySelector('tr[data-n="' + ln + '"]') || table.querySelector('tr[data-o="' + ln + '"]');
    // a finding at its line when that line is open, else in the bar
    for (const f of mine) { const r = f.line && rowAt(f.line); if (r) r.after(faultRow(f, mode === 'unified' ? 3 : 4)); else bar.append(el('div', 'note bad', 'Review: ' + f.text)); }
    if (line) {
      const hit = rowAt(line);
      if (hit) { hit.classList.add('mark'); hit.scrollIntoView({ block: 'center' }); }
    }
  }
  function pick(id, line) {
    if (picked) boxes.get(picked).classList.remove('picked');
    picked = id;
    const b = boxes.get(id);
    if (b.closest('details')) b.closest('details').open = true;
    b.classList.add('picked');
    // up or down only: the columns stay where they start, so the first part is never cut off
    const r = b.getBoundingClientRect(), g = graph.getBoundingClientRect();
    if (r.top < g.top || r.bottom > g.bottom) graph.scrollTop += r.top - g.top - 20;
    show(byId.get(id), line);
  }
  window.addEventListener('resize', () => { if (!details.classList.contains('hide')) draw(); });
  // opened on the first finding, else the first file that needs a look, else the biggest change of the first part
  const order = D.parts.flatMap((p) => D.nodes.filter((n) => n.part === p.part && n.kind !== 'affected' && !outside(n)).sort((a, b) => b.added + b.removed - a.added - a.removed));
  const first = D.findings.find((f) => f.id) || order.find(looks) || rest.find(looks) || order[0];
  // a step: one changed file, in plain words (the second level, between the brief and the code)
  const stepBox = document.getElementById('step');
  const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
  const link = (href, text, cls) => { const a = el('a', cls, text); a.href = href; return a; };
  const stOf = (n) => (n && n.kind === 'added' ? 'new' : n && n.kind === 'removed' ? 'removed' : n && n.kind === 'changed' ? 'changed' : 'same');
  // the steps as rows: one grey line as before; a changed one Before, an arrow, Now; a new one with Nothing before it
  function rowsOf(rows, n) {
    const box = el('div', 'rows'); let k = 0;
    const allNew = n.kind === 'added';
    for (const r of rows) {
      // a line that sums up the steps not shown ("7 more steps, as before"): no number, a link to the code when it has one
      if (r.sum) { const row = r.href ? link(r.href, null, 'row same wide') : el('div', 'row same wide'); row.append(el('span'), el('span', 't', r.sum)); box.append(row); continue; }
      k++;
      const st = r.st === 'new' || r.st === 'changed' || r.st === 'gone' ? r.st : 'same';
      const row = el('div', 'row ' + (st === 'gone' ? 'changed gone' : allNew ? 'new' : st));
      if (r.d) row.style.paddingLeft = (16 + r.d * 22) + 'px';
      if (st === 'same' || allNew || st === 'new') {
        row.classList.add('wide'); row.append(el('span', allNew || st === 'new' ? 'n' : null, allNew || st === 'new' ? String(k) : ''));
        const t = el('span', 't', (allNew || st === 'new' ? '' : k + ' · ') + r.now); if (r.note || (st === 'new' && !allNew)) t.append(el('small', null, r.note || 'new')); row.append(t);
      } else {
        row.append(el('span', 'n', String(k)));
        const was = r.was;
        if (was) { row.append(el('span', 'was', was), el('span', 'arr', '→')); const t = el('span', 'now', r.now); if (r.note) t.append(el('small', null, r.note)); row.append(t); }
        else { row.classList.add('wide'); const t = el('span', 't now', r.now); t.append(el('small', null, r.note || 'changed')); row.append(t); }
      }
      box.append(row);
    }
    return box;
  }
  // a step's rows: only the ones that changed, in the builder's words (lib/briefsteps.mjs), marked from the code; the steps as
  // before one line in all, and what changed that no sentence says a count with a link to the code. The code reader's own
  // sentences never show here: code read aloud is still code.
  function stepRows(s, n) {
    const w = s.written;
    if (!w) return [];
    const before = (t) => cap(String(t || '').replace(/^before,?\s*/i, ''));
    const same = w.rows.filter((r) => r.st === 'same').length;
    const unsaid = w.unsaid.length + w.gone.length + w.outside.filter((x) => x.by !== 'agent').length;
    const code = '#details=' + encodeURIComponent(n.id);
    return [
      ...w.rows.filter((r) => r.st !== 'same').map((r) => ({ st: r.st, now: r.t, was: before(r.before), note: r.st ? '' : 'not checked against the code' })),
      ...w.outside.filter((x) => x.by === 'agent').map((x) => ({ st: x.st === 'removed' ? 'gone' : x.st === 'new' ? 'new' : 'changed', now: cap(x.t), was: '', note: 'elsewhere in this file' })),
      ...(unsaid ? [{ sum: unsaid + (unsaid === 1 ? ' more change' : ' more changes') + ' no sentence describes: see the code', href: code }] : []),
      ...(same ? [{ sum: same + (same === 1 ? ' more step, as before' : ' more steps, as before') }] : []),
    ];
  }
  function closerOf(w) {
    if (!w || !w.closer.length) return;
    stepBox.append(el('h2', null, w.closer.length === 1 ? 'The change, closer' : 'The changes, closer'));
    const grid = el('div', 'closer');
    for (const c of w.closer) {
      const card = el('section', 'box card'); card.append(el('h3', null, c.title));
      if (c.pick.length) { const p = el('div', 'pick'); for (const x of c.pick) { const d = el('div'); d.append(el('div', 'lbl' + (p.children.length ? '' : ' now'), x.when.toUpperCase()), el('b', null, x.then)); if (x.sub) d.append(el('small', null, x.sub)); p.append(d); } card.append(p); }
      if (c.match.length) { card.append(el('p', null, 'These must all match:')); const m = el('div', 'chips'); for (const x of c.match) m.append(el('span', 'chip mt' + (x.changed ? ' changed' : ''), x.t + (x.changed ? ' · changed' : ''))); card.append(m); }
      if (c.note) card.append(el('p', 'quiet', c.note));
      if (c.before) card.append(el('div', 'lbl', 'BEFORE'), el('p', null, c.before));
      if (c.now) card.append(el('div', 'lbl now', 'NOW'), el('p', null, c.now));
      grid.append(card);
    }
    stepBox.append(grid, el('p', 'from', "The builder's words"));
  }
  function stepView(n) {
    if (n.kind === 'affected') { location.replace('#details=' + encodeURIComponent(n.id)); return; }
    const s = (D.steps || {})[n.id] || { title: n.path, lean: { seen: [], askedBy: [], asks: [] } };
    // a file that shares its page with others (one Step for several files) opens that page
    if (s.sameAs && s.sameAs !== n.id) { location.replace('#step=' + encodeURIComponent(s.sameAs)); return; }
    stepBox.replaceChildren();
    // the way a request goes as small pills, this stop filled: the way between the steps
    const nav = el('div', 'stops'); nav.append(link('#', '← Back', 'home'));
    for (const x of (V.line ? V.line.stops : [])) nav.append(x.id ? link('#step=' + encodeURIComponent(x.id), cap(x.title), x.st + (x.id === n.id ? ' on' : '')) : el('span', x.st, cap(x.title)));
    stepBox.append(nav, el('h1', null, cap(s.title)));
    const rows = stepRows(s, n), w = s.written, o = s.order;
    // the count is of the order's own steps: the code's numbers, or the written rows and the changed steps they leave out
    const ch = w ? w.rows.filter((r) => r.st === 'new' || r.st === 'changed').length + w.unsaid.length : o ? o.changed : 0, total = w ? w.rows.length + w.unsaid.length : o ? o.total : 0;
    const count = n.kind === 'added' ? 'All of it is new' : n.kind === 'removed' ? 'Removed by this change' : (w ? w.quiet && !ch : o && o.quiet) ? 'It changed in a detail these steps do not show: read the code' : total ? ch + ' of ' + total + (total === 1 ? ' step' : ' steps') + ' changed' : '';
    const sub = el('p', 'count');
    if (n.unplanned) sub.append(el('span', 'pill', 'Not planned'), document.createTextNode(' '));
    sub.append(document.createTextNode(count));
    stepBox.append(sub);
    // why it is in the change, in the builder's one line
    // (and of the files that share this page)
    for (const x of D.nodes.filter((x) => x.unplanned && x.why && (x.id === n.id || (D.steps || {})[x.id]?.sameAs === n.id))) stepBox.append(el('p', 'why', (x.id === n.id ? '' : x.path.slice(x.path.lastIndexOf('/') + 1) + ': ') + x.why));
    // the values this file moved, as on the first page (made there, from the code)
    const figs = V.figs.filter((f) => f.id === n.id);
    if (figs.length) { const t = el('div', 'tiles'); t.style.marginBottom = '18px'; t.innerHTML = figs.map((f) => f.html).join(''); stepBox.append(t); }
    const box = rows.length ? rowsOf(rows, n) : el('div', 'rows');
    // the review's findings and broken rules about this file, each one line at this step
    for (const f of D.findings.filter((x) => x.id === n.id)) { const a = link('#details=' + encodeURIComponent(n.id) + (f.line ? '@' + f.line : ''), null, 'row fault wide'); const t = el('span', 't'); t.append(el('span', 'pill fault', f.pill), el('span', null, f.say)); a.append(el('span'), t); box.append(a); }
    for (const l of badOf(n.id)) { const a = link('#details=' + encodeURIComponent(l.from), null, 'row fault wide'); const t = el('span', 't'); t.append(el('span', 'pill fault', 'Breaks a rule'), el('span', null, l.bad.why || l.bad.rule)); a.append(el('span'), t); box.append(a); }
    if (box.children.length) stepBox.append(box);
    const other = (s.moved || []).length + (s.fns || []).length + (s.movedOut || []).length;
    // a file whose functions are listed but not read aloud (Rust): what changed in it, by their titles
    const listed = !o && !/[.](m|c)?[jt]sx?$/.test(n.path) && (s.fns || []).some((x) => x.st !== 'moved');
    if (!w && listed) stepBox.append(el('p', 'from', 'Its steps are read aloud for JavaScript and TypeScript files only: what changed in it, by its parts, is below.'));
    // (Rust's functions are compared without the project's reader: lib/rustreader.mjs)
    else if (!w && !o && !((D.reader || /[.]rs$/.test(n.path)) && !s.unread && other)) stepBox.append(el('p', 'from', /[.]rs$/.test(n.path) ? 'No function in it changed: what changed is outside them (types, settings, the order of things).' : !D.reader ? 'Its steps are not read aloud: this project has no code reader yet.' : s.unread ? 'The code reader could not read this file: read the code.' : /[.](m|c)?[jt]sx?$/.test(n.path) ? 'No function in it changed: what changed is outside them (settings, types, the order of things).' : 'Its steps are read aloud for JavaScript and TypeScript files only.'));
    else if (!w) stepBox.append(el('p', 'from', 'The builder did not describe these steps: the code shows them.'));
    // its other functions that changed, came or went, counted (their names are the code's), and where its code went or came from
    if (!w && listed) {
      const box2 = el('div', 'rows');
      for (const [k, t] of [['new', 'New'], ['changed', 'Changed'], ['movedChanged', 'Moved and changed'], ['removed', 'Removed']]) { const fs = (s.fns || []).filter((x) => x.st === k); if (fs.length) box2.append(el('p', 'aside', t + ': ' + fs.map((x) => x.title).join('; ') + '.')); }
      stepBox.append(box2);
    } else if (!w) {
      const by = {}; for (const f of (s.fns || []).filter((x) => (!o || x.key !== o.key) && x.st !== 'moved')) by[f.st] = (by[f.st] || 0) + 1;
      const said = [['new', 'new'], ['changed', 'changed'], ['movedChanged', 'moved and changed'], ['removed', 'removed']].filter(([k]) => by[k]).map(([k, t], i) => by[k] + ' ' + t + (i ? '' : by[k] === 1 ? ' helper' : ' helpers'));
      if (said.length) stepBox.append(link('#details=' + encodeURIComponent(n.id), cap(said.join(', ')) + ': see the code', 'aside'));
    }
    for (const m of s.movedOut || []) stepBox.append(el('div', 'aside', m.n + (m.n === 1 ? ' function' : ' functions') + ' moved from here to ' + m.to + '.'));
    for (const m of s.moved || []) stepBox.append(el('div', 'aside', (m.same ? m.same + ' moved here unchanged from ' + m.from + '. ' : '') + (m.changed.length ? m.changed.length + ' moved here from ' + m.from + ' and changed.' : '')));
    closerOf(w);
    // the chain: who sees it, who asks it, this step, what it uses
    const short = (t) => { const a = t.split(' (')[0]; return a.length > 42 && a.indexOf(', ') > 12 ? a.slice(0, a.indexOf(', ')) : a; };
    const col = (label, xs, me) => { const c = el('div', 'col'); c.append(el('small', null, label)); const said = new Set();
      for (const x of xs.filter((y) => !said.has(short(y.title)) && said.add(short(y.title))).slice(0, 4)) { const cls = 'nb ' + (me ? 'me' : stOf(x.id && byId.get(x.id))); c.append(x.id && !me ? link('#step=' + encodeURIComponent(x.id), cap(short(x.title)), cls) : el('span', cls, cap(short(x.title)))); }
      return c; };
    const seen = s.lean.seen.filter((x) => x.id !== n.id);
    const parts = [...(seen.length ? [col('People see it in', seen)] : []), ...(s.lean.askedBy.length ? [col('Asked by', s.lean.askedBy)] : []), col('This step', [{ title: s.title, id: n.id }], true), ...(s.lean.asks.length ? [col('Uses', s.lean.asks)] : [])];
    if (parts.length > 1) {
      stepBox.append(el('h2', null, 'If it is wrong, you see it here'));
      const chain = el('div', 'box chain');
      parts.forEach((p, i) => { if (i) chain.append(el('span', 'arr', '→')); chain.append(p); });
      stepBox.append(chain);
    }
    const more = el('p', 'more'); more.append(link('#details=' + encodeURIComponent(n.id), 'The code')); stepBox.append(more);
  }
  // the brief first; #step=<file id> its step; #details (or #details=<file id>@<line>) every file and the code, drawn only once seen
  const brief = document.getElementById('brief'), details = document.getElementById('details');
  let opened = false;
  function route() {
    const st = /^#step=(.+)$/.exec(location.hash), sn = st && byId.get(decodeURIComponent(st[1]));
    const m = /^#details(?:=(.+?)(?:@(\d+))?)?$/.exec(location.hash);
    brief.classList.toggle('hide', !!m || !!sn);
    stepBox.classList.toggle('hide', !sn);
    details.classList.toggle('hide', !m);
    if (sn) { stepView(sn); window.scrollTo(0, 0); return; }
    if (!m) return;
    document.documentElement.style.setProperty('--head', details.querySelector('header').offsetHeight + 'px');
    // to the top first: pick() then scrolls the file's marked line into view
    window.scrollTo(0, 0);
    const id = m[1] ? decodeURIComponent(m[1]) : null;
    // it opens on what needs a look; a file asked for by name that needs none shows everything
    if (!opened) { only = lookN > 0; opened = true; }
    if (id && byId.has(id) && !looks(byId.get(id))) only = false;
    filter();
    if (id && byId.has(id)) pick(id, m[2] ? Number(m[2]) : null);
    else if (!picked && first) pick(first.id, first.line);
  }
  window.addEventListener('hashchange', route);
  route();
}
