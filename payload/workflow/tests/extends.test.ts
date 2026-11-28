// What an approved spec builds on (workflow/tools/lib/extends.mjs): the "Extends:" line, and the "Interface:" line when it adds
// a seam's second kind; and the owner's skips of a step back (lib/stepskip.mjs).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { extendsProblems } from '../../workflow/tools/lib/extends.mjs';
import { parseSkips, recentSkips, skipOf } from '../../workflow/tools/lib/stepskip.mjs';

const seams = [{ name: 'sport', values: ['road', 'gravel'] }, { name: 'trip' }, { name: 'trip-type', values: ['day'] }];
const spec = (lines: string, on = '2026-12-01') => `# Spec: x\n${lines}\nOwner approval: approved on ${on}\n`;
const check = (lines: string, opts = {}) => extendsProblems([['x.md', spec(lines)]], { seams, kinds: () => 1, ...opts });

describe('the Extends line', () => {
  it('names a seam of the config, a new seam, or none with a why', () => {
    for (const l of ['Extends: sport', 'Extends: Trip type, a new kind: hut tour', 'Extends: a new seam: weather, made first', 'Extends: none: a typo in the footer text']) {
      assert.deepEqual(check(l + '\nInterface: keeps'), { fails: [], advice: [] }, l);
    }
  });
  it('fails missing, empty, a bare none, or a seam the config does not have', () => {
    for (const l of ['', 'Extends:', 'Extends: <the seam it builds on>', 'Extends: none', 'Extends: sports-car']) assert.equal(check(l).fails.length, 1, l);
    assert.match(check('Extends: sports-car').fails[0], /names no seam.*sport, trip, trip-type/);
    assert.equal(check('Extends: a new seam').fails.length, 1, 'a new seam says its name');
    assert.equal(check('Extends: a new seam:').fails.length, 1);
  });
  it('a spec not approved yet is not read', () => {
    assert.deepEqual(extendsProblems([['new.md', '# Spec\nOwner approval: not yet\n']], { seams }), { fails: [], advice: [] });
  });
  it('the second kind of a seam says whether the interface keeps or changes; the third does not have to', () => {
    assert.match(check('Extends: sport, a new kind: gravel').fails[0], /second kind.*Interface:/);
    assert.equal(check('Extends: sport, a new kind: gravel\nInterface: <only when it adds a second kind>').fails.length, 1);
    assert.deepEqual(check('Extends: sport, a new kind: gravel\nInterface: changes: the climb step moves into the kind, first').fails, []);
    assert.equal(check('Extends: sport, a new kind: gravel\nInterface: changes').fails.length, 1, 'changes says what');
    assert.deepEqual(check('Extends: sport, a new kind: gravel', { kinds: () => 2 }).fails, []);
    const asked: string[] = [];
    check('Extends: sport, a new kind: gravel bike (its own file)\nInterface: keeps', { kinds: (_s: unknown, k: string) => { asked.push(k); return 1; } });
    assert.deepEqual(asked, ['gravel bike'], 'the new kind\'s name is passed, so it is not counted as one there before');
    assert.deepEqual(check('Extends: sport').fails, [], 'a change to a kind that is there is no second kind');
    assert.deepEqual(check('Extends: trip-type, a new kind: hut tour').fails.length, 1, 'trip-type is read, not trip');
    assert.deepEqual(check('Extends: trip, a new kind: hut tour'), { fails: [], advice: [check('Extends: trip, a new kind: hut tour').advice[0]] });
    assert.match(check('Extends: trip, a new kind: hut tour').advice[0], /lists no kind names/);
  });
});

describe('skipping a step back', () => {
  const text = [JSON.stringify({ at: '2026-11-01T10:00:00Z', card: 4, reason: 'demo' }), 'not json', JSON.stringify({ at: '2026-11-20T10:00:00Z', card: 4, reason: 'demo again' }), JSON.stringify({ at: '2026-11-25T10:00:00Z', card: 7 })].join('\n');
  it('keeps the owner\'s reasons, the latest per card, and the recent ones newest first', () => {
    const skips = parseSkips(text);
    assert.equal(skips.length, 2, 'a line with no reason is no skip');
    assert.equal(skipOf(skips, 4)?.reason, 'demo again');
    assert.equal(skipOf(skips, 9), null);
    assert.deepEqual(recentSkips(skips, { days: 14, now: new Date('2026-11-28') }).map((s) => s.reason), ['demo again']);
  });
});
