// npm run test:pages [-- <page.change.html> ...] [--shots <folder>]: checks the change page the way the owner reads it,
// in a few seconds, for the people who work on the kit (never installed in a project):
// 1. colours: changed, new and gone, light and dark, through the charts guide's validator (scripts/dataviz);
// 2. words: the page's text (first page and step pages, not the code) for words that read like code: joined names
//    (warmRadiusM, WARM_MAX_M, warm_max), code words (length, null, undefined), one-letter names, code signs (=>, ===);
//    the code read aloud ("Works out", "Gives back", braces, a call after a colon), a text cut with "…", and a step page
//    with more than 8 lines of steps;
// 3. fit: anything wider than the box it sits in.
// The page is the sample in scripts/pagecheck/ drawn by today's kit, or the pages given (as picture.mjs made them).
// Words and fit need Chrome (CHROME=<path> when it is not found); --shots keeps a picture of each view.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { changePageHtml } from '../payload/workflow/tools/lib/changepage.mjs';
import { loadParser, readable, readFunctions } from '../payload/workflow/tools/lib/codereader.mjs';
import { figuresOf } from '../payload/workflow/tools/lib/figures.mjs';
import { validate } from './dataviz/scripts/validate_palette.js';

const args = process.argv.slice(2), at = args.indexOf('--shots');
const shots = at >= 0 ? resolve(args[at + 1] ?? 'page-shots') : null;
const given = args.filter((a, i) => !a.startsWith('--') && (at < 0 || i !== at + 1));
const found = [];

// 1. colours
const src = readFileSync(new URL('../payload/workflow/tools/lib/changepage.mjs', import.meta.url), 'utf8');
const dark = src.search(/prefers-color-scheme:\s*dark/);
// a colour as #rrggbb (#d33: #dd3333), the validator's form
const colour = (name, from = 0) => new RegExp('--' + name + ':\\s*#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\\b').exec(src.slice(from))?.[1].replace(/^(.)(.)(.)$/, '$1$1$2$2$3$3').replace(/^/, '#');
for (const [mode, from] of [['light', 0], ['dark', dark]]) {
  const marks = ['add', 'chg', 'del'].map((n) => (from && colour(n, from)) || colour(n)), surface = colour('panel', from);
  if (marks.some((m) => !m) || !surface) { found.push('colours: ' + mode + ': the --add, --chg, --del or --panel colour is not found in changepage.mjs'); continue; }
  for (const [check, ok, said] of validate(marks, { mode, surface }).report) if (ok === 'fail' || ok === false) found.push('colours: ' + mode + ' (changed, new, gone: ' + marks.join(' ') + '): ' + check + ': ' + said);
}

// the pages
const tmp = mkdtempSync(join(tmpdir(), 'pagecheck-'));
// a page given by a relative path: from the folder the command was typed in (npm runs the script from the kit's folder)
const pages = given.map((p) => resolve(process.env.INIT_CWD ?? process.cwd(), p)).filter((p) => existsSync(p) || !found.push(p + ': no such page'));
if (!pages.length) {
  const d = JSON.parse(readFileSync(new URL('./pagecheck/sample.json', import.meta.url), 'utf8'));
  const side = (lines, keep) => lines.filter(([s]) => s !== keep).map(([, t]) => t).join('\n');
  // every figure as picture.mjs makes them; the "does nothing" ones need the code reader: @babel/parser from PARSER_ROOT,
  // else the packages npm run typecheck keeps (kit-typecheck-deps-* in the temp folder)
  const kept = readdirSync(tmpdir()).filter((n) => n.startsWith('kit-typecheck-deps-')).map((n) => join(tmpdir(), n)).filter((p) => existsSync(join(p, 'node_modules', '@babel', 'parser')));
  let parse = null;
  for (const root of [process.env.PARSER_ROOT, process.cwd(), ...kept].filter(Boolean)) if ((parse = await loadParser(root))) break;
  if (!parse) found.push('figures: the "does nothing when" figures are not drawn: no @babel/parser (run npm run typecheck once, or PARSER_ROOT=<a folder that has it>)');
  const fnsOf = parse ? (path, t) => (t == null || !readable(path) ? null : readFunctions(parse, path, t) ?? null) : null;
  const texts = d.nodes.filter((x) => x.app && x.kind !== 'affected' && x.lines).map((x) => ({ id: x.id, path: x.path, was: x.kind === 'added' ? null : side(x.lines, '+'), now: x.kind === 'removed' ? null : side(x.lines, '-') }));
  d.figures = figuresOf({ texts, brief: { named: d.brief?.named ?? [], cards: d.brief?.cards ?? [] }, fnsOf }).figures;
  writeFileSync(join(tmp, 'sample.change.html'), changePageHtml(d));
  pages.push(join(tmp, 'sample.change.html'));
}

// 2 and 3: each view drawn by Chrome, its text and what spills out read by a script put in a copy of the page
const chrome = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => p && existsSync(p));
// the view on show: the first page or a step (never the code, #details), read as the owner sees it
const PROBE = '<script>setTimeout(() => { const views = [...document.body.children].filter((e) => !/SCRIPT|PRE/.test(e.tagName) && e.id !== "details" && e.offsetHeight > 0);' +
  ' const out = { text: views.map((v) => v.innerText).join("\\n"), wide: [], rows: document.querySelectorAll("#step:not(.hide) .rows .row:not(.fault)").length };' +
  ' for (const e of views.flatMap((v) => [...v.querySelectorAll("*")])) { const s = getComputedStyle(e); if (e.offsetParent === null || /auto|scroll/.test(s.overflowX) || e.tagName === "svg" || e.closest("svg")) continue;' +
  ' const p = e.parentElement, r = e.getBoundingClientRect(), q = p.getBoundingClientRect(); if ((r.right > q.right + 2 && !/auto|scroll|hidden/.test(getComputedStyle(p).overflowX)) || e.scrollWidth > e.clientWidth + 2) out.wide.push((e.className || e.tagName) + ": " + (e.innerText || "").slice(0, 50)); }' +
  ' const pre = document.createElement("pre"); pre.id = "__probe"; pre.textContent = JSON.stringify(out); document.body.append(pre); }, 400);</script>';
// a word that reads like code, in text the owner reads (a value in quotes is the value as written, left alone)
const CODE_WORDS = new Set(['null', 'undefined', 'nan', 'true', 'false', 'async', 'await', 'const', 'args', 'params', 'impl', 'func', 'fn', 'obj', 'arr', 'str', 'idx', 'ctx', 'cfg', 'tmp']);
const OK_SHORT = new Set(['a', 'i', 'an', 'is', 'or', 'no', 'at', 'of', 'in', 'to', 'by', 'on', 'it', 'up', 'km', 'kg', 'ms', 'id', 'ok', 'if', 'as', 'be', 'do', 'go', 'we', 'he', 'me', 'my', 'so', 'us', 'vs', 'am', 'pm', 'h', 's', 'm', 'x']);
// the code reader's sentences (lib/codereader.mjs) and a cut text: neither may reach the owner (only the code view has them)
export function readAloud(text) {
  return String(text).split('\n').filter((l) => /\bWorks out [\w ]+: |\b[Gg]ives back .+ when .+, else |[{}]|:\s+[a-z][\w.]*\(|[\w.,;)]…/.test(l)).map((l) => l.trim().slice(0, 90));
}
export function codeLike(text) {
  const out = [];
  for (const line of String(text).split('\n')) {
    // a value in quotes, a contraction's end (doesn't, we'll), e.g. and i.e. are no code
    const plain = line.replace(/"[^"]*"|“[^”]*”/g, ' ').replace(/(\w)['’][a-z]+\b/gi, '$1').replace(/\b(?:e\.g|i\.e|etc)\./gi, ' ');
    const hits = [
      ...(plain.match(/\b[a-z]{2,}[A-Z]\w*\b/g) ?? []), ...(plain.match(/\b[A-Za-z]+_\w+\b/g) ?? []),
      ...(plain.match(/=>|===|!==|&&|\|\||\(\)|\w\.\w+\(|\w\.length\b/g) ?? []),
      ...(plain.match(/\b[a-z]+\b/gi) ?? []).filter((w) => CODE_WORDS.has(w.toLowerCase()) || (w.length <= 2 && !OK_SHORT.has(w.toLowerCase()) && !/^[A-Z]+$/.test(w))),
    ];
    if (hits.length) out.push({ line: line.trim().slice(0, 90), words: [...new Set(hits)] });
  }
  return out;
}

if (!chrome) found.push('words and fit: not checked, no Chrome found (CHROME=<path>)');
else for (const page of pages) {
  const html = readFileSync(page, 'utf8'), data = JSON.parse(/<script[^>]*\bid="data"[^>]*>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? 'null');
  // a page without the change page's data (the plan's picture, the board, the trouble map): its one view; a change page needs it
  if (!data && /\.change\.html$/.test(page)) { found.push(page + ': no change page data in it'); continue; }
  const copy = join(tmp, 'probe.html');
  writeFileSync(copy, html.replace(/<\/body>/i, PROBE + '</body>'));
  const steps = (data?.nodes ?? []).filter((n) => n.app && n.kind !== 'affected').map((n) => n.id);
  const name = page.replace(/^.*[\\/]/, '').replace(/\.(change|picture)?\.?html$/, '');
  for (const view of ['', ...steps.map((id) => 'step=' + encodeURIComponent(id))]) {
    const url = pathToFileURL(copy).href + (view ? '#' + view : ''), where = name + (view ? ' #' + decodeURIComponent(view) : ' first page');
    const run = (extra) => execFileSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--window-size=1280,900', '--virtual-time-budget=3000', ...extra, url], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64e6 });
    let dom = '';
    try { dom = run(['--dump-dom']); } catch (e) { found.push(where + ': Chrome failed (' + String(e.message).split('\n')[0] + ')'); continue; }
    const m = /<pre id="__probe">([\s\S]*?)<\/pre>/.exec(dom);
    if (!m) { found.push(where + ': the page did not draw'); continue; }
    const probe = JSON.parse(m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
    for (const h of codeLike(probe.text)) found.push('words: ' + where + ': ' + h.words.join(', ') + ' in "' + h.line + '"');
    for (const l of readAloud(probe.text)) found.push('words: ' + where + ': code read aloud or cut: "' + l + '"');
    if (probe.rows > 8) found.push('words: ' + where + ': ' + probe.rows + ' lines of steps, at most 8');
    for (const w of probe.wide.slice(0, 5)) found.push('fit: ' + where + ': wider than its box: ' + w);
    if (shots) { mkdirSync(shots, { recursive: true }); try { run(['--screenshot=' + join(shots, (name + (view ? '-' + decodeURIComponent(view).replace(/[^\w.-]+/g, '_') : '')) + '.png'), '--window-size=1280,1400']); } catch { found.push(where + ': Chrome made no picture'); } }
  }
}
rmSync(tmp, { recursive: true, force: true });
for (const f of found) console.log(f);
console.log(found.length ? 'pages: ' + found.length + ' to look at' : 'pages: clean (colours, words, fit)' + (shots ? '; pictures in ' + shots : ''));
process.exitCode = found.some((f) => !f.startsWith('words and fit: not checked')) ? 1 : 0;
