// The change page (workflow/tools/picture.mjs --built, lib/changepage.mjs): made from a real diff against main in a throwaway
// project, its files as added, changed, removed and affected, a link a rule forbids in red, the review's findings pinned, a file's
// text kept as text; nothing changed, no page; opened in a session's Orca tab or the browser, and a hand-over that still goes
// through when nothing can open it.
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { briefOf, changePageHtml, findingWords, findingsOf, openingWords, parsePatch, planPageHtml } from '../../workflow/tools/lib/changepage.mjs';
import { flatNames, labelPaths, readNames, sayPath, sortedNamesText, unnamed, usedCodeNames } from '../../workflow/tools/lib/names.mjs';
import { git as sgit, makeRepo, ran, roots, run } from './session-repo';

const made: string[] = [];
// the borrowed packages are let go first, so removing the project never reaches into them
after(() => { for (const d of [...made, ...roots]) { try { unlinkSync(join(d, 'node_modules')); } catch {} rmSync(d, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } });
const ENV = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null', WORKFLOW_NO_OPEN: '' };
const git = (cwd: string, ...a: string[]) => execFileSync('git', a, { cwd, env: ENV, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const put = (dir: string, f: string, text: string) => { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), text); };
const HOSTILE = '</script><img src=x onerror="alert(1)">';

/** A project on main (screens, rules, data), and a branch "tidy" that adds, changes and removes a file and breaks a rule. */
function project(): string {
  const dir = mkdtempSync(join(tmpdir(), 'changepage '));
  made.push(dir);
  cpSync(resolve('workflow/tools'), join(dir, 'workflow/tools'), { recursive: true });
  put(dir, 'workflow/config.json', JSON.stringify({ roots: ['src'], tests: 'tests/**/*.test.ts', parts: { 'src/core': 'Prices' },
    boundaries: [{ name: 'core-not-web', from: 'src/core/**', forbid: ['src/web/**'], why: 'The prices never reach into the screens' }] }));
  put(dir, '.gitignore', 'workflow/specs/\nnode_modules\n');
  // the code reader from the kit project's own packages, as a project has it
  if (existsSync(resolve('node_modules/@babel/parser'))) symlinkSync(resolve('node_modules'), join(dir, 'node_modules'), 'junction');
  put(dir, 'src/core/total.ts', 'export const total = (xs: number[]) => xs.reduce((a, b) => a + b, 0);\n');
  put(dir, 'src/core/old.ts', 'export const old = 1;\n');
  put(dir, 'src/web/view.ts', 'export const view = 1;\n');
  put(dir, 'src/web/basket.ts', "import { total } from '../core/total';\nexport const shown = total([1]);\n");
  put(dir, 'src/data/store.ts', "import { total } from '../core/total';\nexport const kept = total([2]);\n");
  git(dir, 'init', '-q', '-b', 'main'); git(dir, 'add', '-A'); git(dir, 'commit', '-qm', 'start');
  git(dir, 'checkout', '-qb', 'tidy');
  put(dir, 'src/core/total.ts', "import { view } from '../web/view';\nexport const total = (xs: number[]) => xs.reduce((a, b) => a + b, view - 1);\n// " + HOSTILE + '\n');
  rmSync(join(dir, 'src/core/old.ts'));
  // a repository of its own inside, which git lists as a folder
  mkdirSync(join(dir, 'vendor/lib'), { recursive: true }); git(join(dir, 'vendor/lib'), 'init', '-q'); put(dir, 'vendor/lib/x.ts', 'x\n'); git(join(dir, 'vendor/lib'), 'add', '-A'); git(join(dir, 'vendor/lib'), 'commit', '-qm', 'x');
  put(dir, 'src/core/deal.ts', "export const deal = (n: number) => n - 1;\n");
  return dir;
}
const picture = (dir: string, extra: Record<string, string> = {}, ...a: string[]) => spawnSync(process.execPath, ['workflow/tools/picture.mjs', 'tidy', '--built', ...a], { cwd: dir, env: { ...ENV, ...extra }, encoding: 'utf8' });
const dataOf = (html: string) => JSON.parse(/<script type="application\/json" id="data">([\s\S]*?)<\/script>/.exec(html)![1]);
/** A node script that stands in for a program: it writes its arguments to a log and answers as told. */
function stub(dir: string, name: string, body: string): string { const f = join(dir, name + '.cjs'); writeFileSync(f, "const fs=require('fs');fs.appendFileSync(process.env.STUB_LOG,JSON.stringify(process.argv.slice(2))+'\\n');" + body); return f; }
const calls = (log: string) => (existsSync(log) ? readFileSync(log, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as string[]) : []);

describe('the change page', () => {
  it('shows each file as added, changed, removed or affected, the forbidden link red with its reason, and a file\'s text as text', () => {
    const dir = project();
    put(dir, 'workflow/specs/tidy.review.txt', '1. The total counts the deal twice (src/core/total.ts:2). (missing)\n2. Nothing pins it in a test. (tests)\n');
    // the owner's own git settings never change how the diff is read
    const r = picture(dir, { WORKFLOW_NO_OPEN: '1', GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'diff.noprefix', GIT_CONFIG_VALUE_0: 'true' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const file = join(dir, 'workflow/specs/tidy.change.html');
    assert.match(r.stdout, /^page: .*tidy\.change\.html$/m);
    const html = readFileSync(file, 'utf8');
    const d = dataOf(html);
    const kind = (p: string) => d.nodes.find((n: { path: string }) => n.path === p)?.kind;
    assert.deepEqual([kind('src/core/deal.ts'), kind('src/core/total.ts'), kind('src/core/old.ts'), kind('src/data/store.ts'), kind('src/web/basket.ts')], ['added', 'changed', 'removed', 'affected', 'affected']);
    assert.equal(d.parts.find((p: { part: string }) => p.part === 'src/core').name, 'Prices', 'a part goes by the project\'s own name');
    assert.deepEqual([d.totals.files, d.totals.added, d.totals.removed], [3, 4, 2]);
    const id = (p: string) => d.nodes.find((n: { path: string }) => n.path === p).id;
    const red = d.links.find((l: { from: string; to: string }) => l.from === id('src/core/total.ts') && l.to === id('src/web/view.ts'));
    assert.equal(red?.bad?.why, 'The prices never reach into the screens');
    assert.equal(d.links.find((l: { from: string }) => l.from === id('src/data/store.ts'))?.bad, null, 'a link no rule forbids is plain');
    // the review's first finding is pinned to its file and line, the second names none and is only listed
    assert.deepEqual(d.findings.map((f: { id: string | null; line: number | null }) => [f.id, f.line]), [[id('src/core/total.ts'), 2], [null, null]]);
    // the hostile line is data, never markup: the page holds it only escaped
    assert.ok(!html.includes(HOSTILE), 'the file\'s text never reaches the page as markup');
    assert.ok(d.nodes.find((n: { path: string }) => n.path === 'src/core/old.ts').lines.length, 'a changed file has its lines');
    assert.ok(d.nodes.find((n: { path: string }) => n.path === 'src/core/total.ts').lines.some((l: string[]) => l[0] === '+' && l[1].includes(HOSTILE)));
    assert.doesNotMatch(html, /<(?:link|img)[^>]+(?:src|href)="https?:/, 'nothing is loaded from the internet');
  });
  it('draws the plan in the same look: its End state, the parts with a dot per file by the spec\'s words, the diagram and files folded', () => {
    const dir = project();
    put(dir, 'workflow/specs/plan.md', 'End state: the basket and the receipt agree. This spec: is it\n## Beside\n- \x60src/core/total.ts\x60: not this\n## Files That Change (3)\n- \x60core/total.ts\x60: the basket total, counted once\n- \x60src/web/basket.ts\x60 and \x60src/data/store.ts\x60: both read it\n- \x60src/core/fresh.ts\x60: changes\n- \x60src/web/view.ts\x60\n');
    const r = spawnSync(process.execPath, ['workflow/tools/picture.mjs', 'plan'], { cwd: dir, env: { ...ENV, WORKFLOW_NO_OPEN: '1' }, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const html = readFileSync(join(dir, 'workflow/specs/plan.picture.html'), 'utf8');
    assert.match(html, /<h1>The basket and the receipt agree\.<\/h1><p class="from">From the plan, before anything is built<\/p>/);
    assert.match(html, /<div class="part on"><b>Prices<\/b><a class="fd changed w" title="The basket total, counted once">The basket total, counted once<\/a><a class="fd new w" title="Fresh\.ts">Fresh\.ts<\/a><\/div>/, 'a file by the spec\'s words; "changes" says nothing, so its name; a few files said in words');
    assert.match(html, /<details class="more"><summary>The parts and the links between them<\/summary>/, 'the diagram folded');
    assert.doesNotMatch(html, /title="[^"]*(?:Not this|both read it)/i, 'only the file\'s own line under Files that change, and never a line naming two');
    assert.match(html, /<li><i class="fd changed"><\/i>View\.ts <small>src\/web\/view\.ts<\/small><\/li>/, 'the files folded, the plain title first');
  });
  it('says how to try it first: the builder\'s Try: lines, three at most, the owner\'s own values last; none written, said', () => {
    const dir = project();
    put(dir, 'workflow/specs/tidy.brief.txt', 'Headline: The receipt shows the basket total.\n');
    const none = picture(dir, { WORKFLOW_NO_OPEN: '1' });
    assert.match(none.stdout, /^brief: nothing to try on the page: Try: <what to type or click> \| <what should appear>, two or three$/m);
    assert.match(readFileSync(join(dir, 'workflow/specs/tidy.change.html'), 'utf8'), /<p class="lede">[^<]*There are no steps to try yet, so ask the agent for two or three before you call it done\.[^<]*<\/p>/);
    put(dir, 'workflow/specs/tidy.brief.txt', 'Headline: The receipt shows the basket total.\nStep: total.ts\nOpen: http://127.0.0.1:5174/basket\nTry: three items | "54" shows\nTry: an empty basket | 0 | not 3\nTry: two | 2\nTry: four | 4\n');
    const r = picture(dir, { WORKFLOW_NO_OPEN: '1' });
    assert.doesNotMatch(r.stdout, /nothing to try/);
    const html = readFileSync(join(dir, 'workflow/specs/tidy.change.html'), 'utf8');
    assert.match(html, /<p class="open"><b>Open<\/b> <a href="http:\/\/127\.0\.0\.1:5174\/basket"/);
    assert.match(html, /<ol class="try"><li><span>Three items<\/span> <b>&quot;54&quot; shows<\/b><\/li><li><span>An empty basket<\/span> <b>0 | not 3<\/b><\/li><li><span>Two<\/span> <b>2<\/b><\/li><li class="own"><span>With your own values<\/span>/, 'read after a Step: too; three steps at most, the owner\'s own values last');
    assert.match(r.stdout, /^brief: too long, shorten it and hand over again: Try: 4 lines, at most 3/m, 'a fourth step is said');
  });
  it('makes no page when nothing changed against main, and says so in one line', () => {
    const dir = project();
    git(dir, 'checkout', '-q', '--', '.'); git(dir, 'clean', '-qfd', 'src'); git(dir, 'reset', '-q', '--hard');
    const r = picture(dir, { WORKFLOW_NO_OPEN: '1' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /^page: none, nothing changed against main yet$/m);
    assert.equal(existsSync(join(dir, 'workflow/specs/tidy.change.html')), false);
  });
  it('opens in the browser, and when nothing can open it the command still ends well with the file\'s path', () => {
    const dir = project();
    const log = join(dir, 'open.log');
    const ok = picture(dir, { WORKFLOW_OPEN: stub(dir, 'open-ok', ''), STUB_LOG: log });
    assert.equal(ok.status, 0, ok.stderr);
    assert.match(ok.stdout, /^page: .*tidy\.change\.html \(open in the browser\)$/m);
    assert.equal(calls(log)[0][0], pathToFileURL(join(dir, 'workflow/specs/tidy.change.html')).href);
    const no = picture(dir, { WORKFLOW_OPEN: stub(dir, 'open-no', 'process.exit(1)'), STUB_LOG: log });
    assert.equal(no.status, 0, no.stderr);
    assert.match(no.stdout, /^page: .*tidy\.change\.html \(could not open it: open the file in a browser\)$/m);
  });
  it('opens in the session\'s own Orca tab, and a second run reloads that tab instead of adding one', () => {
    const dir = project();
    git(dir, 'add', '-A'); git(dir, 'commit', '-qm', 'tidy'); git(dir, 'checkout', '-q', 'main');
    const cfg = JSON.parse(readFileSync(join(dir, 'workflow/config.json'), 'utf8'));
    writeFileSync(join(dir, 'workflow/config.json'), JSON.stringify({ ...cfg, session: { orchestrator: 'orca' } }));
    git(dir, 'commit', '-qam', 'orca');
    const wt = join(dir, 'wt'); git(dir, 'worktree', 'add', '-q', wt, 'tidy');
    writeFileSync(join(wt, 'workflow/config.json'), JSON.stringify({ ...cfg, session: { orchestrator: 'orca' } }));
    const log = join(dir, 'orca.log');
    const url = pathToFileURL(join(dir, 'workflow/specs/tidy.change.html')).href;
    const orca = stub(dir, 'orca', "const a=process.argv.slice(2);console.log(JSON.stringify(a[0]==='tab'&&a[1]==='list'?{result:{tabs:JSON.parse(process.env.TABS||'[]')}}:{ok:true}))");
    const first = spawnSync(process.execPath, [join(dir, 'workflow/tools/picture.mjs'), 'tidy', '--built'], { cwd: wt, env: { ...ENV, WORKFLOW_ORCA: orca, STUB_LOG: log }, encoding: 'utf8' });
    assert.match(first.stdout, /\(open in the session's browser tab\)/, first.stdout + first.stderr);
    const made1 = calls(log).find((c) => c[0] === 'tab' && c[1] === 'create')!;
    assert.deepEqual([made1[2], made1[3], made1[4], made1[6]], ['--url', url, '--worktree', '--focus']);
    assert.match(made1[5], /^path:.*wt$/, 'in the session folder\'s own tab');
    writeFileSync(log, '');
    spawnSync(process.execPath, [join(dir, 'workflow/tools/picture.mjs'), 'tidy', '--built'], { cwd: wt, env: { ...ENV, WORKFLOW_ORCA: orca, STUB_LOG: log, TABS: JSON.stringify([{ browserPageId: 'p1', url }]) }, encoding: 'utf8' });
    assert.deepEqual(calls(log).map((c) => c.slice(0, 2).join(' ')), ['tab list', 'reload --page', 'tab switch']);
  });
  it('leads with the brief as the builder wrote it, says when its lines use code names, and puts the plan beside what was built', () => {
    const dir = project();
    put(dir, 'src/core/deal.ts', '// The deal: three for the price of two (card #4).\nexport const deal = (n: number) => n - 1;\n');
    put(dir, 'workflow/specs/tidy.md', 'End state: the basket and the receipt agree. This spec: is it\n## What the user sees\n- Both say 54. Test: "same total"\n## Files that change\n- `src/core/total.ts`: the total\n');
    put(dir, 'workflow/specs/tidy.review.txt', '1. The total is off (src/core/total.ts:2).\n');
    // without a brief: the plan's end state as the headline, marked, and no sentences from the plan
    put(dir, 'workflow/specs/tidy.brief.txt', '');
    picture(dir, { WORKFLOW_NO_OPEN: '1' });
    const bare = readFileSync(join(dir, 'workflow/specs/tidy.change.html'), 'utf8');
    assert.match(bare, /<h1>The basket and the receipt agree\.<\/h1><p class="lede">[^<]*The agent wrote no summary, so this page was put together from the plan and the code\.<\/p>/);
    assert.doesNotMatch(bare, /What the plan said|Both say 54/);
    put(dir, 'workflow/specs/tidy.brief.txt', 'Headline: The receipt shows the basket\'s total.\nCard: The total\nBefore: The receipt said 81.\nNow: It says 54, from dealPrice.\nFiles: deal.ts\n');
    const r = picture(dir, { WORKFLOW_NO_OPEN: '1' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /^brief: names from the code in its lines: dealPrice$/m);
    const html = readFileSync(join(dir, 'workflow/specs/tidy.change.html'), 'utf8');
    const d = dataOf(html);
    assert.equal(d.brief.headline, 'The receipt shows the basket\'s total.');
    assert.match(html, /<h1>The receipt shows the basket's total\.<\/h1>/);
    assert.match(html, /<h3>The total <b>· not planned<\/b><\/h3>/, 'a card whose file the plan did not name says so');
    const deal = d.nodes.find((n: { path: string }) => n.path === 'src/core/deal.ts');
    assert.deepEqual([deal.app, deal.unplanned], [true, true]);
    assert.match(r.stdout, /^brief: src\/core\/deal\.ts was not planned: say why, Why: deal\.ts \| <one line>$/m, 'a file the plan left out asks for its why');
    put(dir, 'workflow/specs/tidy.brief.txt', 'Headline: The receipt shows the basket\'s total.\nWhy: nope.ts | nothing\nCard: The total\nNow: It says 54, the receipt for the basket says 81.\nPath: You pay > The deal = deal.ts\nStep: deal.ts\nWhy: deal.ts|the deal sets the price\n');
    const why = picture(dir, { WORKFLOW_NO_OPEN: '1' });
    assert.equal(dataOf(readFileSync(join(dir, 'workflow/specs/tidy.change.html'), 'utf8')).nodes.find((n: { path: string }) => n.path === 'src/core/deal.ts').why, 'the deal sets the price');
    assert.match(why.stdout, /^brief: Why: nope\.ts names no figure, and no file the plan left out$/m);
    assert.doesNotMatch(why.stdout, /deal\.ts was not planned/, 'a Why: beside its Step, with no spaces round the bar, is read');
    assert.match(why.stdout, /^brief: Card "The total": 81 is in no value the change moved/m, 'a number past the cut is still checked');
    put(dir, 'workflow/specs/tidy.brief.txt', 'Headline: The receipt shows the basket\'s total.\nCard: The total\nBefore: The receipt said 81.\nNow: It says 54, from dealPrice.\nFiles: deal.ts\n');
    assert.match(html, /<a class="item" href="#step=n\d+"><span class="pill not">Not planned<\/span><span>The total changed, but the plan did not mention it, so check why<\/span>/, 'an unplanned file is a line to look at, said by the card that names it, ends in what to check, and opens its step');
    assert.match(html, /<b>Prices<\/b>(?:<a class="fd [^"]*"[^>]*>[^<]*<\/a>)+<br><small class="not">2 not planned<\/small>/, 'the parts strip says how many files the plan missed, and where');
    assert.doesNotMatch(html, /<table class="plan"|Worth a look/, 'no plan table and no verdict box on the first page');
    assert.match(html, /<span class="pill fault">Fault<\/span><span>The total is off\.<\/span>/, 'a finding on the first page is a plain sentence, without its file and line');
    assert.match(html, /<div id="details" class="hide">/, 'every file and the code are one click away, not first');
    assert.match(html, /href="#step=n\d+"/, 'a dot opens its step');
    assert.match(html, /href="#details=n\d+@2"/, 'a finding on the brief opens its own line');
    // a value the change moved is a figure, read from the code; a card's number no value holds and a Name: for nothing are said
    put(dir, 'src/core/deal.ts', '// The deal: three for the price of two (card #4).\n// How many you pay for\nexport const PAID_ITEMS = 2;\nexport const deal = (n: number) => n - 1;\n');
    put(dir, 'workflow/specs/tidy.brief.txt', 'Headline: The receipt shows the basket\'s total.\nName: PAID_ITEMS | You pay for\nName: GONE_MS | Nothing\nCard: The total\nBefore: The receipt said 81.\nNow: It says 54.\n');
    const fig = picture(dir, { WORKFLOW_NO_OPEN: '1' }, '--figures');
    assert.match(fig.stdout, /^figures: PAID_ITEMS \(src\/core\/deal\.ts\): new, 2 · You pay for is now 2$/m);
    assert.match(fig.stdout, /^brief: a figure can say why it changed, behind a click: Why: PAID_ITEMS \| <one line>$/m, 'a figure with no why asks for one');
    put(dir, 'workflow/specs/tidy.brief.txt', 'Headline: The receipt shows the basket\'s total.\nName: PAID_ITEMS | You pay for\nWhy: paid_items | the third one is free\nCard: The total\nBefore: The receipt said 81.\nNow: It says 54.\n');
    const withWhy = picture(dir, { WORKFLOW_NO_OPEN: '1' });
    assert.match(readFileSync(join(dir, 'workflow/specs/tidy.change.html'), 'utf8'), /<details class="whyf"><summary>Why it changed, in the agent's words<\/summary><p>the third one is free<\/p><\/details><\/section>/, 'the figure\'s why behind a click, said to be the agent\'s');
    assert.doesNotMatch(withWhy.stdout, /names no figure|a figure can say why/);
    put(dir, 'workflow/specs/tidy.brief.txt', 'Headline: The receipt shows the basket\'s total.\nName: PAID_ITEMS | You pay for\nName: GONE_MS | Nothing\nCard: The total\nBefore: The receipt said 81.\nNow: It says 54.\n');
    picture(dir, { WORKFLOW_NO_OPEN: '1' }, '--figures');
    assert.match(fig.stdout, /^brief: Name: GONE_MS names no value the change moved/m);
    assert.match(fig.stdout, /^brief: Card "The total": 81 is in no value the change moved/m);
    assert.match(readFileSync(join(dir, 'workflow/specs/tidy.change.html'), 'utf8'), /<section class="tile fig"><h3>You pay for is now 2<\/h3><div class="big">2<\/div>/, 'the title is the sentence for a new value');
    put(dir, 'src/core/deal.ts', '// The deal: three for the price of two (card #4).\nexport const deal = (n: number) => n - 1;\n');
    put(dir, 'workflow/specs/tidy.brief.txt', 'Headline: The receipt shows the basket\'s total.\nCard: The total\nBefore: The receipt said 81.\nNow: It says 54, from dealPrice.\nFiles: deal.ts\n');
    picture(dir, { WORKFLOW_NO_OPEN: '1' });
    // the build changed after the brief was written (a round of feedback): the brief is said to be out of date, until it is written again
    put(dir, 'src/core/deal.ts', '// The deal: three for the price of two (card #4).\nexport const deal = (n: number) => n - 2;\n');
    const old = picture(dir, { WORKFLOW_NO_OPEN: '1' });
    assert.match(old.stdout, /^brief: written before the last change to the build: still true\?/m);
    assert.match(readFileSync(join(dir, 'workflow/specs/tidy.change.html'), 'utf8'), /before its last change, so parts of it may be out of date/);
    put(dir, 'workflow/specs/tidy.brief.txt', 'Headline: The receipt shows the basket total, less two.\n');
    assert.doesNotMatch(picture(dir, { WORKFLOW_NO_OPEN: '1' }).stdout, /still true/);
    // no brief: the plan's end state leads, and the hand-over says the brief is missing
    rmSync(join(dir, 'workflow/specs/tidy.brief.txt'));
    const r2 = picture(dir, { WORKFLOW_NO_OPEN: '1' });
    assert.match(r2.stdout, /^brief: none written: the page starts from the plan's end state/m);
    assert.equal(dataOf(readFileSync(join(dir, 'workflow/specs/tidy.change.html'), 'utf8')).brief.headline, 'the basket and the receipt agree.');
  });
  it('reads each changed file aloud as a step, its changed line beside the one it replaced', { skip: !existsSync(resolve('node_modules/@babel/parser')) && 'no @babel/parser here: npm i -D @babel/parser' }, () => {
    const dir = project();
    const r = picture(dir, { WORKFLOW_NO_OPEN: '1' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const d = dataOf(readFileSync(join(dir, 'workflow/specs/tidy.change.html'), 'utf8'));
    const total = d.steps[d.nodes.find((n: { path: string }) => n.path === 'src/core/total.ts').id];
    assert.equal(total.order.title, 'total');
    assert.deepEqual(total.order.steps.map((s: { st: string }) => s.st), ['changed']);
    assert.equal(d.reader, true);
    const old = d.steps[d.nodes.find((n: { path: string }) => n.path === 'src/core/old.ts').id];
    assert.deepEqual(old.fns.map((f: { st: string }) => f.st), [], 'a removed file with no function lists none');
    // the builder's words for the step, marked from the code step they name
    put(dir, 'workflow/specs/tidy.brief.txt', 'Headline: The receipt shows the basket total.\n\nPath: You pay > The total is added up = total.ts\n\nStep: total.ts\nTitle: The total is added up\n1: Add up the basket | Before, it left the deal out.\n');
    assert.equal(picture(dir, { WORKFLOW_NO_OPEN: '1' }).status, 0);
    const d2 = dataOf(readFileSync(join(dir, 'workflow/specs/tidy.change.html'), 'utf8'));
    const t2 = d2.steps[d2.nodes.find((n: { path: string }) => n.path === 'src/core/total.ts').id];
    assert.deepEqual([t2.title, t2.written.rows[0].st, t2.written.rows[0].by], ['The total is added up', 'changed', 'code']);
    assert.deepEqual(d2.path.map((p: { title: string; changed: boolean }) => [p.title, p.changed]), [['You pay', false], ['The total is added up', true]]);
    // an unplanned file is said by the job its Step names, not its own opening words
    put(dir, 'src/core/deal.ts', '// The deal: three for the price of two.\nexport const deal = (n: number) => n - 1;\n');
    put(dir, 'workflow/specs/tidy.md', 'End state: x.\n## Files that change\n- `src/core/total.ts`: the total\n');
    put(dir, 'workflow/specs/tidy.brief.txt', 'Headline: x.\n\nStep: deal.ts\nTitle: Three for the price of two\nnew: The deal is taken off\n');
    picture(dir, { WORKFLOW_NO_OPEN: '1' });
    assert.match(readFileSync(join(dir, 'workflow/specs/tidy.change.html'), 'utf8'), /Not planned<\/span><span>Three for the price of two changed, but the plan did not mention it, so check why<\/span>/);
    // one Step for two files doing one job: one page, the second file's dot opens the first's; a file with no Step is said
    put(dir, 'workflow/specs/tidy.brief.txt', 'Headline: The receipt shows the basket total.\n\nStep: total.ts, old.ts, src/core/total.ts\nTitle: The total, and the old one gone\n1: Add up the basket\n');
    const r3 = picture(dir, { WORKFLOW_NO_OPEN: '1' });
    const d3 = dataOf(readFileSync(join(dir, 'workflow/specs/tidy.change.html'), 'utf8'));
    const id3 = (p: string) => d3.nodes.find((n: { path: string }) => n.path === p).id;
    assert.deepEqual([d3.steps[id3('src/core/old.ts')].sameAs, d3.steps[id3('src/core/old.ts')].title], [id3('src/core/total.ts'), 'The total, and the old one gone']);
    assert.match(r3.stdout, /^brief: no Step: for src\/core\/deal\.ts/m);
    assert.doesNotMatch(r3.stdout, /in an earlier Step/, 'one file named twice in one Step is not two Steps');
    // a file whose own steps the code reads and that changed keeps its own page: the shared page's numbers are not its
    put(dir, 'workflow/specs/tidy.brief.txt', 'Headline: x.\n\nStep: total.ts, deal.ts\n1: Add up the basket\n');
    assert.match(picture(dir, { WORKFLOW_NO_OPEN: '1' }).stdout, /deal\.ts has changed steps of its own/);
  });
  it('leads with the card\'s title when no headline was written, and says when nothing names the change', () => {
    const dir = project();
    const log = join(dir, 'gh.log');
    const gh = stub(dir, 'gh', "process.stdout.write(JSON.stringify({ title: 'Bike rides are planned by our own router', labels: [{ name: 'effort: small' }] }));");
    git(dir, 'config', 'branch.tidy.card', '856');
    const r = picture(dir, { WORKFLOW_NO_OPEN: '1', WORKFLOW_GH: gh, STUB_LOG: log });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const html = readFileSync(join(dir, 'workflow/specs/tidy.change.html'), 'utf8');
    assert.match(html, /<h1>Bike rides are planned by our own router<\/h1><p class="lede">[^<]*put together from the card and the code\.<\/p>/);
    assert.deepEqual(calls(log)[0].slice(0, 3), ['issue', 'view', '856']);
    // a bug with something to look at (a broken rule) opens its page at the hand-over; with nothing, it is made and not opened
    const loud = picture(dir, { WORKFLOW_NO_OPEN: '1', WORKFLOW_GH: gh, STUB_LOG: log }, '--handover');
    assert.doesNotMatch(loud.stdout, /not opened/, 'a broken rule (a Watch verdict) opens the page; a review finding below tests the lines to look at alone');
    put(dir, 'src/core/total.ts', 'export const total = (xs: number[]) => xs.reduce((a, b) => a + b, 1);\n');
    put(dir, 'workflow/specs/tidy.md', 'End state: x.\n## Files that change\n- \x60src/core/total.ts\x60\n- \x60src/core/deal.ts\x60\n- \x60src/core/old.ts\x60\n');
    const quiet = picture(dir, { WORKFLOW_NO_OPEN: '1', WORKFLOW_GH: gh, STUB_LOG: log }, '--handover');
    assert.match(quiet.stdout, /^page: not opened: a small change with nothing to look at \(open it: .*tidy\.change\.html\)$/m, quiet.stdout);
    assert.ok(existsSync(join(dir, 'workflow/specs/tidy.change.html')), 'the page is made all the same');
    put(dir, 'workflow/specs/tidy.review.txt', '1. Nothing pins the total in a test. (tests)\n');
    assert.doesNotMatch(picture(dir, { WORKFLOW_NO_OPEN: '1', WORKFLOW_GH: gh, STUB_LOG: log }, '--handover').stdout, /not opened/, 'a review finding is a line to look at: the page opens');
    rmSync(join(dir, 'workflow/specs/tidy.review.txt'));
    git(dir, 'config', 'branch.tidy.card', '856,857');
    assert.doesNotMatch(picture(dir, { WORKFLOW_NO_OPEN: '1', WORKFLOW_GH: gh, STUB_LOG: log }, '--handover').stdout, /not opened/, 'a session of two cards is never small');
    git(dir, 'config', 'branch.tidy.card', '856');
    assert.doesNotMatch(picture(dir, { WORKFLOW_NO_OPEN: '1', WORKFLOW_GH: gh, STUB_LOG: log }).stdout, /not opened/, 'asked for by hand, it opens');
    rmSync(join(dir, 'workflow/specs/tidy.md'));
    git(dir, 'config', '--unset', 'branch.tidy.card');
    picture(dir, { WORKFLOW_NO_OPEN: '1' });
    assert.match(readFileSync(join(dir, 'workflow/specs/tidy.change.html'), 'utf8'), /<h1>What tidy changes<\/h1><p class="lede">[^<]*put together from the code alone\.<\/p>/);
  });
  it('names a file and a part from workflow/names.json, and says which names the first page lacks', () => {
    const dir = project();
    put(dir, 'lib/x.ts', 'export const x = 1;\n');
    put(dir, 'workflow/names.json', JSON.stringify({ 'src/core/total.ts': 'The basket total', 'src/web': 'The shop pages', lib: 'Small helpers', 'src/data/store.ts': 'a name far too long here', 'src/web/view.ts': ' ' }).replace(/^/, String.fromCharCode(0xfeff)));
    const r = picture(dir, { WORKFLOW_NO_OPEN: '1' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const d = dataOf(readFileSync(join(dir, 'workflow/specs/tidy.change.html'), 'utf8'));
    const id = (p: string) => d.nodes.find((n: { path: string }) => n.path === p).id;
    assert.equal(d.steps[id('src/core/total.ts')].title, 'The basket total', 'a file goes by its name');
    assert.equal(d.appPartNames.find((p: { part: string }) => p.part === 'src/web').name, 'The shop pages', 'a part goes by its name');
    assert.equal(d.parts.find((p: { part: string }) => p.part === 'lib')?.name, 'Small helpers', 'a one-folder part goes by its name too');
    assert.match(r.stdout, /^names: "src\/data\/store\.ts": "a name far too long here" has 6 words, at most 4$/m, 'a name too long is said');
    assert.match(d.steps[id('src/core/deal.ts')].title, /^Prices, file \d$/, 'a file with no name and no opening words: its part and a number');
    assert.doesNotMatch(r.stdout, /^names: src\/core\/total\.ts /m, 'a named file is not asked for');
    assert.doesNotMatch(r.stdout, /is not JSON/, 'a byte-order mark first is read past');
    assert.match(r.stdout, /^names: "src\/web\/view\.ts": " " is empty$/m, 'an empty name is said, and not used');
    assert.match(r.stdout, /^names: src\/core\/deal\.ts needs a name/m, 'a new file of the app is asked for, so the list grows with the app');
    const bare = picture(project(), { WORKFLOW_NO_OPEN: '1' });
    assert.doesNotMatch(bare.stdout, /^names: .*names\.json is not/m, 'no names file is no problem');
  });
  it('lists what the whole app has no name for yet, with a hint from each file\'s opening comment (npm run names)', () => {
    const dir = project();
    put(dir, 'src/web/basket.ts', "// The basket: what you are about to buy. It adds up the prices.\nimport { total } from '../core/total';\nexport const shown = total([1]);\n");
    put(dir, 'tests/basket.test.ts', 'x\n');
    put(dir, 'workflow/names.json', JSON.stringify({ 'src/core/total.ts': 'The basket total', 'src/web': 'The shop pages', 'src/gone.ts': 'Something gone' }));
    const r = spawnSync(process.execPath, ['workflow/tools/names.mjs'], { cwd: dir, env: ENV, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /^names: 1 of 5 files and 1 of 3 parts have a name in workflow\/names\.json$/m, r.stdout);
    assert.match(r.stdout, /^missing: src\/core$/m, 'a part without a name, parts first');
    assert.match(r.stdout, /^missing: src\/web\/basket\.ts\tThe basket: what you are about to buy\.$/m, 'a file with the first sentence of its comment');
    assert.doesNotMatch(r.stdout, /tests\/basket|src\/core\/total\.ts/, 'no test, and no file that has a name');
    assert.match(r.stdout, /^names: "src\/gone\.ts" names a file or folder that is gone: take it out$/m);
    assert.match(r.stdout, /^next: add each to workflow\/names\.json/m);
    const j = JSON.parse(spawnSync(process.execPath, ['workflow/tools/names.mjs', '--json'], { cwd: dir, env: ENV, encoding: 'utf8' }).stdout);
    assert.deepEqual([j.files, j.parts, j.missing[0]], [5, 3, { key: 'src/core', kind: 'part', hint: '' }]);
    assert.equal(readFileSync(join(dir, 'workflow/names.json'), 'utf8'), '{\n  "src": {\n    "gone.ts": "Something gone",\n    "core": {\n      "total.ts": "The basket total"\n    },\n    "web": {\n      "name": "The shop pages"\n    }\n  }\n}\n', 'kept in order, nested by folder');
    put(dir, 'workflow/names.json', '{ "src/web": "The shop pages", "src": { "web": { "name": "Shop pages" } } }');
    assert.match(spawnSync(process.execPath, ['workflow/tools/names.mjs'], { cwd: dir, env: ENV, encoding: 'utf8' }).stdout, /^names: workflow\/names\.json left as it is, not put in order: a key is written twice/m, 'never rewritten when a name would be lost');
    assert.equal(readFileSync(join(dir, 'workflow/names.json'), 'utf8'), '{ "src/web": "The shop pages", "src": { "web": { "name": "Shop pages" } } }');
    put(dir, 'workflow/names.json', JSON.stringify({ 'src/core/total.ts': 'The basket total', 'src/web': 'The shop pages' }));
    assert.equal(spawnSync(process.execPath, ['workflow/tools/names.mjs', '--say', 'src/core/total.ts', 'src/web/basket.ts'], { cwd: dir, env: ENV, encoding: 'utf8' }).stdout,
      'src/core/total.ts   The basket total\nsrc/web/basket.ts   no name yet, in The shop pages: add one to workflow/names.json\n');
    // a setting or function many files use, with the comment over it
    put(dir, 'src/core/total.ts', '/** Adds up the prices. Never negative. */\nexport const total = (xs: number[]) => xs.reduce((a, b) => a + b, 0);\n');
    const used = spawnSync(process.execPath, ['workflow/tools/names.mjs', '--used', '2'], { cwd: dir, env: ENV, encoding: 'utf8' }).stdout;
    assert.match(used, /^missing: total \(used in 2 files; src\/core\/total\.ts\)\tAdds up the prices\.$/m, used);
    assert.doesNotMatch(spawnSync(process.execPath, ['workflow/tools/names.mjs'], { cwd: dir, env: ENV, encoding: 'utf8' }).stdout, /^missing: total/m, 'used in fewer than 5 files: not asked for');
  });
  it('keeps the names file by folder and finds the code names many files use', () => {
    assert.equal(sortedNamesText({ isBike: 'Bike rides', 'src/web/b.ts': 'B', 'src/core': 'Rules', 'src/web': 'Screens', 'src/core/a.ts': 'A', lib: 'Helpers', WAIT_MS: 'Pause' }, (k) => k.includes('/') || k === 'lib'),
      '{\n  "lib": {\n    "name": "Helpers"\n  },\n  "src": {\n    "core": {\n      "name": "Rules",\n      "a.ts": "A"\n    },\n    "web": {\n      "name": "Screens",\n      "b.ts": "B"\n    }\n  },\n  "Settings and functions": {\n    "isBike": "Bike rides",\n    "WAIT_MS": "Pause"\n  }\n}\n');
    assert.deepEqual([...readNames('{ "src": { "web": { "name": "Screens", "ui": { "a.ts": "A" } }, "core/b.ts": "B" }, "Settings and functions": { "isBike": "Bike rides" }, "src/c.ts": "C" }').names],
      [['src/web', 'Screens'], ['src/web/ui/a.ts', 'A'], ['src/core/b.ts', 'B'], ['isBike', 'Bike rides'], ['src/c.ts', 'C']], 'nested and flat keys read alike');
    assert.deepEqual(unnamed({ files: ['src/web/ui/deep/a.ts', 'src/web/b.ts'], names: new Map([['src/web/ui', 'Panels']]), partOf: (f) => f.split('/').slice(0, 2).join('/') }).map((m) => m.kind + ' ' + m.key),
      ['part src/web', 'folder src/web/ui/deep', 'file src/web/b.ts', 'file src/web/ui/deep/a.ts'], 'a folder inside a part is asked for too');
    const texts = new Map([['a.ts', 'export const WAIT_MS = 1;\nexport function isBike() {}\nexport const Card = 1;\nexport type T = 1;\n'], ['b.ts', "import { WAIT_MS, isBike as bike, Card } from './a';\n"], ['c.ts', "import { WAIT_MS } from './a';\nimport type { isBike } from './a';\n"]]);
    assert.deepEqual(usedCodeNames(texts, 1), [{ name: 'WAIT_MS', file: 'a.ts', uses: 2 }, { name: 'isBike', file: 'a.ts', uses: 1 }], 'a type import and a Capitalised name do not count');
    assert.deepEqual(usedCodeNames(new Map([['a.ts', 'export const config = 1;\nexport const W = 2;\n'], ['b.ts', 'export const config = 2;\n'], ['c.ts', "import  type { W } from './a'\nimport { config, W } from './a'\n"], ['d.ts', "import { W } from 'some-package';\n"]]), 1),
      [{ name: 'W', file: 'a.ts', uses: 1 }], 'a name two files export, a package import and a spaced import type do not count');
    assert.deepEqual(flatNames(JSON.parse(sortedNamesText({ 'src/v1.2/a.ts': 'A', 'src/v1.2': 'Old' }, (k) => k.includes('/')))), [['src/v1.2', 'Old'], ['src/v1.2/a.ts', 'A']], 'a folder with a dot keeps its name and its files');
    const said = new Map([['src/pipeline/climb/route-up.ts', 'Routing a way up'], ['src/pipeline/climb', 'Planning ways up']]);
    assert.equal(labelPaths('hot: src/pipeline/climb/route-up.ts changed; src/x/y.ts and Routing a way up (src/pipeline/climb/route-up.ts)', said),
      'hot: Routing a way up (src/pipeline/climb/route-up.ts) changed; src/x/y.ts and Routing a way up (src/pipeline/climb/route-up.ts)', 'a named path said by its name first, once');
    const plan = planPageHtml({ topic: 't', parts: [{ name: 'The route planner', files: [{ title: 'Timing', st: 'new', fold: '' }, { title: 'Routing a way up', st: 'changed', fold: 'Planning ways up' }] }] });
    assert.match(plan, /<b>The route planner<\/b><div class="fold"><a class="fd new w" title="Timing">Timing<\/a><\/div><div class="fold"><small>Planning ways up<\/small><a class="fd changed w" title="Routing a way up">Routing a way up<\/a>/, 'a part opens by its folders, each file by its name');
    assert.deepEqual([sayPath(said, 'src/pipeline/climb/route-up.ts'), sayPath(said, 'src/pipeline/climb/new.ts')], [{ name: 'Routing a way up', in: 'Planning ways up' }, { name: '', in: 'Planning ways up' }]);
  });
  it('reads a brief and a file\'s opening words by fixed rules', () => {
    const lim = briefOf('Headline: Maps load early.\nCard: How long a route takes to plan now\nBefore: slow\nNow: fast\nWhy: cache.ts | the map is kept so a second ask is quick\nWhy: lone.ts\nPath: You ask > It plans\nStep: a.ts\n1: Reads the map and the bike profile and the turns that are forbidden here | Before, it read only the map\n', null);
    assert.deepEqual([lim.cards[0].title, lim.whys, lim.sections.steps[0].rows[0].t], ['How long a route takes to plan now', [{ file: 'cache.ts', t: 'the map is kept so a second ask is quick' }], 'Reads the map and the bike profile and the turns that are forbidden here'], 'a title over six words, a step over ten: kept whole (never cut); a Why: with no line is not read');
    assert.deepEqual(lim.long.map((l) => l.split(' has ')[0]), ['Card:', 'a step'], 'what is too long is said');
    assert.deepEqual(briefOf('Headline: ' + 'word '.repeat(16) + '\nCard: A\nNow: ' + 'b '.repeat(6) + '\n'.repeat(1) + ('Card: C\nBefore: one two three four five six\nNow: one two three four five six\n').repeat(5), null).long.map((l) => l.split(/ ha(?:s|ve) /)[0]), ['Headline:', 'the cards'], 'a long headline and too many words in all');
    assert.deepEqual(briefOf('Now: It loads early.\nheadline:  Maps load early. \n', '').cards, [{ title: '', before: '', now: 'It loads early.', files: [] }]);
    const none = briefOf(null, 'End state: <the best version>. This spec: is it\n## What the user sees\n- none\n');
    assert.deepEqual([none.headline, none.from], [null, null], 'a line as the template left it says nothing');
    assert.equal(briefOf('Name: PAID_ITEMS | You pay for\n', null).wrote, true, 'a brief of Name: lines only is a brief');
    assert.deepEqual(briefOf('Headline: Uses `x`, WARM_WAIT_MS and warm-map.ts', null).names, ['`x`', 'WARM_WAIT_MS', 'warm-map.ts']);
    assert.equal(openingWords([['+', '#!/usr/bin/env node'], ['+', '/**'], ['+', ' * Loading the map early. Once it stays.'], ['+', ' */']]), 'Loading the map early');
    assert.equal(openingWords([['+', 'import x;'], ['+', '// later']]), '', 'a file that opens with code says nothing');
    assert.equal(openingWords([['-', '//! The old router.']]), 'The old router', 'a removed file is read as it was');
    assert.equal(openingWords([['+', '#map { height: 100% }']]), '', 'a style sheet\'s #id is code, not a comment');
    assert.deepEqual(briefOf('Card: Totals\nNow: 54\nCard:\nNow: works on iPhone, with Node.js\n', null).cards.map((c) => c.now), ['54', 'works on iPhone, with Node.js']);
    assert.deepEqual(briefOf('Headline: Works on your iPhone and macOS, with Node.js', null).names, [], 'product words are no code names');
    assert.equal(briefOf('Card: Totals\nNow: 54\n', 'End state: they agree.').wrote, true, 'cards with no headline are still written');
    assert.equal(openingWords([['+', '// Which phase the facts fit (no I/O here; the script reads them).']]), 'Which phase the facts fit', 'a bracket the sentence leaves open goes');
    assert.equal(openingWords([['+', '// ' + 'x'.repeat(120)]]), '', 'a sentence over 90 characters is left out, never cut');
    assert.deepEqual(findingWords('A ride cached as a walk is still shown (src/data/cache.ts:8). (missing) It keeps the old key.'), { text: 'A ride cached as a walk is still shown.', pill: 'Fault' });
    assert.deepEqual(findingWords('the test buys without a voucher (tests/basket.test.ts). (tests)'), { text: 'The test buys without a voucher.', pill: 'No test' }, 'a finding tagged (tests) is a missing test');
  });
  it('reads a diff and the review\'s findings, and a big change is drawn only as it is clicked', () => {
    const patch = 'diff --git a/src/a b.ts b/src/a b.ts\nindex 1..2 100644\n--- a/src/a b.ts\n+++ b/src/a b.ts\n@@ -1,2 +1,2 @@\n keep\n-old\n+new\n\\ No newline at end of file\ndiff --git a/logo.png b/logo.png\nBinary files a/logo.png and b/logo.png differ\n';
    assert.deepEqual(parsePatch(patch, ['src/a b.ts', 'logo.png']), { 'src/a b.ts': [[' ', 'keep'], ['-', 'old'], ['+', 'new']], 'logo.png': null });
    assert.deepEqual(findingsOf('> 1. A voucher shows the old total (web/basket.ts:41). (missing)\n>    It adds the prices itself.\n', ['src/web/basket.ts']),
      [{ n: 1, text: 'A voucher shows the old total (web/basket.ts:41). (missing) It adds the prices itself.', path: 'src/web/basket.ts', line: 41 }]);
    const nodes = Array.from({ length: 100 }, (_, i) => ({ id: 'n' + i, path: 'src/core/f' + i + '.ts', part: 'src/core', kind: 'added' as const, added: 30, removed: 0, lines: Array.from({ length: 30 }, (_, k) => ['+', 'line ' + k] as ['+', string]) }));
    const html = changePageHtml({ topic: 'big', nodes, parts: [{ part: 'src/core', name: 'Rules' }], totals: { files: 100, added: 3000, removed: 0 } });
    assert.doesNotMatch(html.replace(/<script[\s\S]*?<\/script>/g, ''), /line 0/, 'no line of a diff is on the page before a file is clicked');
    assert.equal(dataOf(html).nodes.length, 100);
    // no way through the imports (Rust, say): the parts' line, a part the change touches marked changed
    const parts2 = changePageHtml({ topic: 'rs', nodes: nodes.slice(0, 1), parts: [{ part: 'src/core', name: 'Rules' }], way: [{ title: 'Screens', id: null, changed: false }, { title: 'Our router', id: null, changed: true }] });
    assert.match(parts2, /<h2>Where it goes<\/h2><div class="box lineBox"><ol class="line"><li><span class="s"><i class="dot same"><\/i><b>Screens<\/b><\/span><\/li><li><span class="s"><i class="dot changed"><\/i><b>Our router<\/b>/);
  });
});

describe('the hand-over opens the change page', () => {
  it('still goes through when nothing can open the page, and says where the page is', () => {
    const r = makeRepo();
    cpSync(resolve('workflow/tools'), join(r.main, 'workflow/tools'), { recursive: true });
    sgit(r.main, 'add', '-A'); sgit(r.main, 'commit', '-qm', 'tools'); sgit(r.main, 'push', '-q');
    ran(r, 'h');
    writeFileSync(join(r.wt('h'), 'h.txt'), 'being built\n');
    // the last review's findings, fixed since: the build handed over again shows none of them
    mkdirSync(join(r.wt('h'), 'workflow/specs'), { recursive: true });
    writeFileSync(join(r.wt('h'), 'workflow/specs/h.review.txt'), '1. The total is wrong (h.txt:1). (missing)\n');
    r.env.WORKFLOW_NO_OPEN = ''; r.env.WORKFLOW_OPEN = stub(r.root, 'open-no', 'process.exit(1)'); r.env.STUB_LOG = join(r.root, 'open.log');
    const h = run(r, '--handover', 'h');
    assert.ok(h.ok, h.out);
    assert.match(h.out, /^page: .*h\.change\.html \(could not open it: open the file in a browser\)$/m);
    assert.equal(existsSync(join(r.wt('h'), 'workflow/specs/h.review.txt')), false);
    assert.doesNotMatch(readFileSync(join(r.main, 'workflow/specs/h.change.html'), 'utf8'), /The total is wrong/);
  });
});
