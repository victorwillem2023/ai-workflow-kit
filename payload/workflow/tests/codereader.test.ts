// The code read aloud for the change page's steps (lib/codereader.mjs, lib/steps.mjs): sentences by fixed rules, a function's
// own comment used only when its name is the project's only one, a step marked as before, changed or new against the old
// code, code that moved found as moved, and the way a request goes read from the imports.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { compareSteps, loadParser, projectWords, readFunctions } from '../../workflow/tools/lib/codereader.mjs';
import { changeSteps, importersOf, leaning, wayThrough } from '../../workflow/tools/lib/steps.mjs';

const parse = await loadParser(process.cwd());
const RULE = `/** Whether our router takes the request. */
export function ownTakes(req: Ask): boolean {
  if (req.trip || (req.avoid?.length ?? 0) > 0) return false;
  if (req.waypoints.length < 2) return false;
  return true;
}`;

describe('the code read aloud', () => {
  it('reads a function as sentences, titled by its own comment', { skip: !parse && 'no @babel/parser in this project' }, () => {
    const [f] = readFunctions(parse!, 'takes.ts', RULE) ?? [];
    assert.equal(f.key, 'ownTakes');
    assert.equal(f.title, 'whether our router takes the request');
    assert.deepEqual(f.steps.map((s) => s.t), ['When trip or any avoid: gives back no', 'When waypoints length less than 2: gives back no', 'Gives back yes']);
  });
  it('finds methods and functions held in an object, and says a call by the comment of a name defined once only', { skip: !parse && 'no parser' }, () => {
    const words = projectWords([['a.ts', '/** The cache key of a request. */\nfunction keyOf(r) { return 1; }\n/** The total of a basket. */\nfunction total(x) {}\n'], ['b.ts', 'function total(y) {}\n']]);
    assert.equal(words.doc.get('keyOf'), 'the cache key of a request');
    assert.equal(words.doc.has('total'), false, 'two functions called total: either could be meant');
    const fns = readFunctions(parse!, 'r.ts', 'class Router { route(r) { const key = keyOf(r); return total(key); } }\nconst api = { load: () => 1 };\n', words) ?? [];
    assert.deepEqual(fns.map((f) => f.key), ['Router.route', 'api.load']);
    assert.deepEqual(fns[0].steps.map((s) => s.t), ['Works out key: the cache key of a request', 'Gives back total (key)']);
  });
  it('says a file it cannot read is unread, never that its functions went, and reads markup in a .js file', { skip: !parse && 'no parser' }, () => {
    assert.equal(readFunctions(parse!, 'a.ts', 'export function a( {'), null);
    assert.deepEqual(readFunctions(parse!, 'Basket.js', 'export function Basket() { return <div>{1}</div>; }')?.map((f) => f.key), ['Basket']);
    const half = changeSteps(parse!, [{ path: 'a.ts', was: 'export function a() {}', now: 'export function a( {' }], {})['a.ts'];
    assert.deepEqual([half.unread, half.fns, half.order], [true, [], null]);
  });
  it('marks each step as before, changed or new, a changed one beside the line it replaced', () => {
    const was = [{ d: 0, t: 'Works out opts: a' }, { d: 0, t: 'Works out key: k' }, { d: 0, t: 'Gives back route' }];
    const now = [{ d: 0, t: 'Works out profile: p' }, { d: 0, t: 'Works out opts: b' }, { d: 0, t: 'Works out key: k2' }, { d: 0, t: 'Gives back route' }];
    const c = compareSteps(was, now);
    assert.deepEqual(c.steps.map((s) => [s.st, s.was ?? '']), [['new', ''], ['changed', 'Works out opts: a'], ['changed', 'Works out key: k'], ['same', '']]);
    assert.deepEqual(compareSteps(was, now.slice(3)).gone, ['Works out opts: a', 'Works out key: k']);
  });
  it('finds code that moved to another file, unchanged or changed, and what is gone', { skip: !parse && 'no parser' }, () => {
    const was = 'export function a(x) { return x + 1; }\nexport function b(x) { return x * 2; }\nexport function c() { return 0; }\n';
    const out = changeSteps(parse!, [{ path: 'old.ts', was, now: '' }, { path: 'new.ts', was: null, now: 'export function a(x) { return x + 1; }\nexport function b(x) { return x * 3; }\n' }], {});
    assert.deepEqual(out['new.ts'].fns.map((f) => [f.key, f.st, f.from]), [['a', 'moved', 'old.ts'], ['b', 'movedChanged', 'old.ts']]);
    assert.deepEqual(out['new.ts'].moved, [{ from: 'old.ts', same: 1, changed: ['b'] }]);
    assert.deepEqual(out['old.ts'].fns.map((f) => [f.key, f.st]), [['c', 'removed']]);
    assert.deepEqual(out['old.ts'].movedOut, [{ to: 'new.ts', n: 2 }], 'the file it left says where it went');
  });
  it('finds the way a request goes through two changed files, led in from a screen, and what leans on a file', () => {
    const imports = new Map([['web/page.ts', ['web/form.ts']], ['web/form.ts', ['core/a.ts']], ['core/a.ts', ['core/b.ts', 'core/x.ts']], ['core/b.ts', []], ['core/x.ts', []]]);
    const screen = (f: string) => f.startsWith('web/');
    assert.deepEqual(wayThrough(imports, new Set(['core/a.ts', 'core/b.ts']), screen)?.map((s) => s.path), ['web/form.ts', 'core/a.ts', 'core/b.ts']);
    assert.equal(wayThrough(imports, new Set(['core/b.ts', 'core/x.ts']), screen), null, 'two changed files no chain joins: no way');
    assert.deepEqual(leaning('core/b.ts', imports, importersOf(imports), screen), { seen: ['web/form.ts', 'web/page.ts'], askedBy: ['core/a.ts'], asks: [] });
  });
});
