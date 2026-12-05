// The trouble-spot map (picture.mjs --trouble, lib/troublemap.mjs; opened by npm run board -- --show): the flagged parts red beside
// the quiet ones, the app's picture folded (a part it does not draw boxed on its own), under each the files that keep coming back
// as bars and the last ships there as a timeline, a subject kept as text; a card on a quiet part opens nothing; the same page is not opened twice.
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { troubleMermaid, troublePageHtml, troubleParts } from '../../workflow/tools/lib/troublemap.mjs';

const made: string[] = [];
after(() => { for (const d of made) rmSync(d, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); });
const ENV = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t', WORKFLOW_NO_OPEN: '1' };
const put = (dir: string, f: string, text: string) => { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), text); };
const HOSTILE = '<img src=x onerror="alert(1)">';
const ship = (i: number, files: string[], extra: Record<string, unknown> = {}) => ({ at: new Date(Date.UTC(2026, 10, 1 + i)).toISOString(), topic: 't' + i, cards: [100 + i], subject: 'Ship ' + i, files, areas: ['area: Prices'], type: 'feature', ...extra });

describe('the trouble-spot map', () => {
  it('finds the flagged parts, by a file or an area, with the files that keep coming back and the last ships there', () => {
    const records = [
      ...Array.from({ length: 6 }, (_, i) => ship(i, ['src/core/total.ts', 'src/core/total.test.ts', 'docs/PRICES.md'])),
      ship(6, ['src/core/total.ts', 'src/core/tax.ts'], { type: 'bug', subject: 'Total fixed ' + HOSTILE }),
      ship(7, ['src/web/view.ts'], { areas: ['area: Screens'] }),
    ];
    const parts = troubleParts({ records, files: ['src/core/total.ts'], areas: ['Screens'] });
    assert.deepEqual(parts.map((p) => p.part), ['src/core', 'src/web']);
    assert.deepEqual(parts[0].files, [{ file: 'src/core/total.ts', ships: 7, back: 1 }], 'a test or a doc never counts; a file once is no pattern');
    assert.deepEqual(parts[0].ships.map((s) => s.tag), ['#106', '#105', '#104', '#103'], 'the last ships, newest first');
    assert.equal(parts[1].files.length, 0);
    const mermaid = troubleMermaid('flowchart TD\n  p0["Prices"]', { 'src/core': 'p0' }, ['src/core', 'src/router'], { 'src/router': 'Router' });
    assert.match(mermaid, /t0\["Router<br>src\/router"\]/, 'a flagged part the picture does not draw gets its own box');
    assert.match(mermaid, /class p0,t0 hot/);
    const html = troublePageHtml({ card: { number: 7, title: 'Tax ' + HOSTILE }, why: ['code: #7 ...'], mermaid, parts });
    assert.ok(!html.includes(HOSTILE), 'a title or a subject is text, never markup');
    assert.match(html, /Ship 5/);
    const more = troublePageHtml({ parts: [{ part: 'src', of: 2, files: [{ file: 'src/.htaccess', ships: 2, back: 0 }], ships: [{ at: '2026-11-01', tag: '#1', subject: 'Add test fixtures' }] }] });
    assert.match(more, /<b>\.htaccess<\/b>/, 'a dot file keeps its name');
    assert.match(more, /<li><small>2026-11-01<\/small>Add test fixtures/, 'fixtures are no repair');
    assert.match(html, /<details class="more"><summary>The app's parts and the links between them<\/summary><div class="map"><svg class="diagram"/, 'the picture folded');
    assert.match(html, /<ol class="when"><li class="fix"><small>2026-11-07<\/small>Total fixed/, 'the last changes as a timeline, a repair marked');
    assert.doesNotMatch(html, /<(?:link|img|script)[^>]+(?:src|href)="https?:/, 'nothing is loaded from the internet');
  });

  it('opens from npm run board -- --show for a card the records flag, and not for a card on a quiet part', () => {
    const dir = mkdtempSync(join(tmpdir(), 'trouble '));
    made.push(dir);
    cpSync(resolve('workflow/tools'), join(dir, 'workflow/tools'), { recursive: true });
    put(dir, 'workflow/config.json', JSON.stringify({ roots: ['src'], tests: 'tests/**/*.test.ts', board: { repo: 'me/app', project: 1, owner: 'me', columns: ['Backlog', 'Ready', 'In progress', 'Done'], labels: { areas: ['area: Prices'] } } }));
    put(dir, '.gitignore', 'workflow/specs/\n');
    put(dir, 'src/core/total.ts', "import { view } from '../web/view';\nexport const total = view;\n");
    put(dir, 'src/web/view.ts', 'export const view = 1;\n');
    execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: dir, env: ENV });
    execFileSync('git', ['add', '-A'], { cwd: dir, env: ENV }); execFileSync('git', ['commit', '-qm', 'start'], { cwd: dir, env: ENV });
    // src/core/total.ts changed in 8 of the last ships: it keeps coming back
    writeFileSync(join(dir, '.git', 'workflow-shipped.jsonl'), Array.from({ length: 8 }, (_, i) => JSON.stringify(ship(i, ['src/core/total.ts']))).join('\n') + '\n');
    const card = (n: number, title: string) => JSON.stringify({ number: n, title, body: '', state: 'OPEN', url: 'https://github.com/me/app/issues/' + n, labels: [], projectItems: [{ status: { name: 'Backlog' } }] });
    const gh = join(dir, 'gh.cjs');
    writeFileSync(gh, "const a=process.argv.slice(2);const c={'7':" + JSON.stringify(card(7, 'The total rounds src/core/total.ts down')) + ",'8':" + JSON.stringify(card(8, 'A new colour for the header')) + "};console.log(a[0]==='issue'&&a[1]==='view'?c[a[2]]:'[]')");
    const opener = join(dir, 'open.cjs');
    writeFileSync(opener, 'process.exit(0)');
    const show = (n: number, open = opener) => spawnSync(process.execPath, ['workflow/tools/board.mjs', '--show', String(n), '--spots'], { cwd: dir, env: { ...ENV, WORKFLOW_NO_OPEN: '', WORKFLOW_GH: gh, WORKFLOW_OPEN: open }, encoding: 'utf8' });
    const page = join(dir, 'workflow/specs/trouble-7.html');
    const quiet = show(8);
    assert.equal(quiet.status, 0, quiet.stdout + quiet.stderr);
    assert.doesNotMatch(quiet.stdout, /^page:/m, 'a card on a quiet part opens nothing');
    assert.equal(existsSync(join(dir, 'workflow/specs/trouble-8.html')), false);
    const read = spawnSync(process.execPath, ['workflow/tools/board.mjs', '--show', '7'], { cwd: dir, env: { ...ENV, WORKFLOW_GH: gh }, encoding: 'utf8' });
    assert.match(read.stdout, /^code: #7/m);
    assert.doesNotMatch(read.stdout, /^page:/m, 'a card read for its text, without --spots, opens nothing');
    const r = show(7);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /^code: #7 is likely to change src\/core\/total\.ts/m);
    assert.match(r.stdout, /^page: .*trouble-7\.html \(open in the browser\)$/m);
    const html = readFileSync(page, 'utf8');
    assert.match(html, /<div class="part bad"><b>[^<]+<\/b><small>1 file comes back often<\/small><\/div><div class="part"><b>[^<]+<\/b><small>quiet<\/small>/, 'the flagged part red, the rest quiet');
    assert.match(html, /<div class="bar"><b>Total<\/b><span class="track"><i style="width:100%"><\/i><\/span><em>8 changes<\/em>/, 'a file that keeps coming back as a bar, by its title');
    assert.match(html, /<li>Total: src\/core\/total\.ts<\/li>/, 'its name, without the .ts, and its path folded under the page');
    assert.match(show(7).stdout, /^page: .*trouble-7\.html \(open already\)$/m, 'the same page is not opened again');
    // a page that could not be opened opens the next time
    rmSync(page);
    const fail = join(dir, 'fail.cjs');
    writeFileSync(fail, 'process.exit(1)');
    assert.match(show(7, fail).stdout, /could not open it/);
    assert.match(show(7).stdout, /^page: .*trouble-7\.html \(open in the browser\)$/m);
    assert.equal(troubleParts({ records: [], files: ['Makefile'] })[0].part, '.', 'a file with no folder is still a file, in the top folder');
  });
});
