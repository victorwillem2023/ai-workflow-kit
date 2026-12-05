// The board as a picture (npm run board -- --next and --together, lib/boardpage.mjs): what is in progress, what starts now in
// which session, what waits and why, what comes later; an arrow for each "waits for", the goal's cards marked, a box per card
// linking to it, a title shown as text; nothing to show, no page; and --next still ends well when nothing can open the page.
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { boardColumns, boardPageHtml } from '../../workflow/tools/lib/boardpage.mjs';

const made: string[] = [];
after(() => { for (const d of made) rmSync(d, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); });
type Card = { number: number; title: string; state: string; labels: string[]; column: string | null; body?: string };
const card = (number: number, title: string, labels: string[] = [], column: string | null = 'Backlog', body = ''): Card => ({ number, title, state: 'open', labels, column, body });

describe('the board page', () => {
  const all = [
    card(1, 'Saved routes list', ['effort: small', 'feature'], 'In progress'),
    card(2, 'Receipt total', ['effort: small', 'bug']),
    card(3, 'Pay by invoice', ['effort: medium', 'feature']),
    card(4, 'Invoice PDF', ['effort: small', 'feature'], 'Backlog', 'Depends on: #3'),
    card(5, 'Dark mode <script>', ['ui']),
    card(6, 'Old idea', [], 'Backlog'),
    card(7, 'Built, to try', [], 'Waiting for your check', 'Depends on: #3'),
    card(8, 'Outside the goal', [], 'Backlog', 'Depends on: #3'),
    card(9, 'Made along the way', ['to sort'], 'Backlog', 'Depends on: #3'),
  ];
  const plan = { limit: 3, count: 1, free: 2, sessions: [[2], [3]], after: [{ card: 5, by: 1, place: 'src/web', running: true }, { card: 7, by: 3, needs: true }, { card: 9, by: 3, needs: true }] };
  it('puts each card in its column, a session with its command, what waits with why in plain words, the goal marked, and an arrow for "waits for"', () => {
    const d = boardColumns({ ranked: [all[1], all[2], all[4], all[5]], all, plan, goal: [3, 4], types: ['feature', 'bug', 'ui'], repo: 'me/app' })!;
    assert.deepEqual(d.columns.map((c) => c.title), ['In progress', 'Start now', 'Waits', 'Later']);
    assert.deepEqual(d.columns[0].groups[0].cards, [1]);
    assert.deepEqual(d.columns[1].groups.map((g) => [g.command, g.cards]), [['/work 2', [2]], ['/work 3', [3]]]);
    assert.deepEqual(d.columns[2].groups[0].cards, [5, 4]);
    assert.equal(d.cards[5].why, 'After #1 (in progress): both change the same part of the app', 'in plain words on the page');
    assert.match(String(d.cards[5].full), /#5 after #1 \(in progress\), both change src\/web/, 'the folder kept for a hover');
    assert.equal(d.cards[4].why, 'Needs #3 first');
    assert.deepEqual(d.columns[3].groups[0].cards, [6]);
    assert.deepEqual([d.cards[3].goal, d.cards[4].goal, d.cards[2].goal], [true, true, false]);
    assert.deepEqual([d.cards[3].size, d.cards[3].type, d.cards[6].size], ['medium', 'feature', null]);
    assert.equal(d.cards[2].url, 'https://github.com/me/app/issues/2');
    assert.deepEqual(d.links, [{ from: 4, to: 3 }], 'a card built and waiting to be tried, or outside the goal, does not wait');
    assert.match(d.columns[0].sub, /1 of 3 places taken$/);
    const free = boardColumns({ ranked: [all[2]], all, plan: null })!;
    assert.deepEqual(free.columns[2].groups[0].cards, [4, 8], 'with no goal: every card still to start, never one still to sort');
    const html = boardPageHtml({ ...d, goal: 'Invoices', start: '/work 2 3', offers: ['one session: #2 + #6'], notes: ['could not place #6'] });
    assert.match(html, /class="offers quiet"><li>could not place #6/);
    assert.match(html, /<h2><b class="n">2<\/b>Start now<\/h2>/, 'each column counted first');
    assert.match(html, /<div class="group" title="\/work 2"><h3><span>Session 1<\/span><\/h3>/, 'a session\'s command in a hover, not on the page');
    assert.match(html, /<div class="why" title="#5 after #1 \(in progress\), both change src\/web">After #1/);
    assert.ok(!html.includes('Dark mode <script>'), 'a title is text, never markup');
    assert.match(html, /Dark mode &lt;script&gt;/);
    assert.match(html, /href="https:\/\/github\.com\/me\/app\/issues\/4"/);
    assert.doesNotMatch(html, /<(?:link|img)[^>]+(?:src|href)="https?:/, 'nothing is loaded from the internet');
  });
  it('shows a long wait list only in part, and says how much', () => {
    const many = Array.from({ length: 20 }, (_, i) => card(10 + i, 'Waits ' + i, [], 'Backlog', 'Depends on: #2'));
    const d = boardColumns({ ranked: [all[1]], all: [all[1], ...many], startable: ['Backlog'], plan: { limit: 2, count: 0, free: 2, sessions: [[2]], after: [] }, later: 12 })!;
    assert.equal(d.columns[2].groups[0].cards.length, 12);
    assert.match(d.columns[2].sub, /12 of 20 shown/);
    assert.equal(d.columns[2].n, 20, 'the count says every card, not the ones shown');
    const later = boardColumns({ ranked: many.map((c) => ({ ...c, body: '' })), all: many.map((c) => ({ ...c, body: '' })), startable: ['Backlog'], plan: null, later: 12 })!;
    assert.deepEqual([later.columns[3].n, later.columns[3].groups[0].cards.length], [20, 12]);
    assert.match(later.columns[3].sub, /best first \(12 of 20 shown\)/);
    assert.match(boardPageHtml(later), /<h2><b class="n">20<\/b>Later<\/h2>/, 'the page counts them all too');
  });
  it('makes no page when nothing is in progress and nothing can start', () => {
    assert.equal(boardColumns({ ranked: [], all: [{ ...card(9, 'Done'), state: 'closed', column: 'Done' }], plan: null }), null);
  });
});

describe('the board page from npm run board -- --next', () => {
  it('is made from the board, and the command ends well when nothing can open it', () => {
    const dir = mkdtempSync(join(tmpdir(), 'boardpage '));
    made.push(dir);
    cpSync(resolve('workflow/tools'), join(dir, 'workflow/tools'), { recursive: true });
    const columns = ['Backlog', 'Ready', 'In progress', 'Waiting for your check', 'Done'];
    writeFileSync(join(dir, 'workflow/config.json'), JSON.stringify({ roots: ['src'], board: { repo: 'me/app', project: 1, owner: 'me', columns, types: ['feature', 'bug'], wip: 2 } }));
    const cards = [{ number: 2, title: 'Receipt total', state: 'OPEN', labels: [{ name: 'bug' }, { name: 'effort: small' }], projectItems: [{ status: { name: 'Backlog' } }], body: '' },
      { number: 4, title: 'Invoice PDF', state: 'OPEN', labels: [{ name: 'feature' }], projectItems: [{ status: { name: 'Backlog' } }], body: 'Depends on: #2' }];
    const gh = join(dir, 'gh.cjs');
    writeFileSync(gh, "const a=process.argv.slice(2);const c=" + JSON.stringify(JSON.stringify(cards)) + ";console.log(a[0]==='issue'&&a[1]==='list'?c:'[]')");
    const open = join(dir, 'open.cjs');
    writeFileSync(open, 'process.exit(1)');
    execFileSync('git', ['init', '-q'], { cwd: dir });
    const r = spawnSync(process.execPath, ['workflow/tools/board.mjs', '--next', '3'], { cwd: dir, encoding: 'utf8', env: { ...process.env, WORKFLOW_GH: gh, WORKFLOW_NO_OPEN: '', WORKFLOW_OPEN: open } });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /^page: .*board\.html \(could not open it: open the file in a browser\)$/m);
    const html = readFileSync(join(dir, 'workflow/specs/board.html'), 'utf8');
    assert.match(html, /#2<\/span><span class="t">Receipt total/);
    assert.match(html, /Invoice PDF/);
    assert.match(html, /#4 needs #2 first/);
  });
});
