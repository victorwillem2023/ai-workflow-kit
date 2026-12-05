// The end-state line of an approved spec (workflow/tools/lib/endstate.mjs): the gate refuses one with no best version named.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { endStateOf, endStateProblems, itemTestProblems, missingTests } from '../../workflow/tools/lib/endstate.mjs';

const spec = (endState: string | null, approval = 'approved on 2026-11-18 (by running /build)') =>
  `# Spec: plan-weeks\n\nCard: #12, type feature\n${endState == null ? '' : `End state: ${endState}\n`}Owner approval: ${approval}\n`;

describe('the end state of a spec', () => {
  it('reads the line after "End state:"', () => {
    assert.equal(endStateOf(spec('one rule decides every week. This spec: is it.')), 'one rule decides every week. This spec: is it.');
    assert.equal(endStateOf(spec(null)), null);
  });
  it('refuses an approved spec whose End state line is missing, empty or still the placeholder', () => {
    for (const line of [null, '', '<the best version, in one sentence>. This spec: <is it | a step toward it>', '. This spec: is it.']) {
      const { fails } = endStateProblems([['plan-weeks.md', spec(line)]]);
      assert.equal(fails.length, 1, `refused: ${line}`);
      assert.match(fails[0], /plan-weeks\.md: the "End state:" line is/);
    }
  });
  it('passes a filled line, and leaves a spec that is not approved yet alone', () => {
    assert.deepEqual(endStateProblems([['a.md', spec('one rule decides every week. This spec: is it.')]]), { fails: [], advice: [] });
    assert.deepEqual(endStateProblems([['a.md', spec('', 'not yet')]]), { fails: [], advice: [] });
  });
  it('advises when a step does not say what becomes of the rest, and not when it names a card or "no card"', () => {
    const step = 'one rule decides every week. This spec: a step toward it, because the store is card #9 first';
    assert.equal(endStateProblems([['a.md', spec(step)]]).advice.length, 0);
    const bare = endStateProblems([['a.md', spec('one rule decides every week. This spec: a step toward it, because it is big')]]);
    assert.equal(bare.fails.length, 0);
    assert.match(bare.advice[0], /^advice: workflow\/specs\/a\.md is a step toward its end state and does not say what becomes of the rest: ask the owner/);
    assert.equal(endStateProblems([['a.md', spec('one rule decides every week. This spec: a step toward it; the rest: no card (the owner said no)')]]).advice.length, 0, 'the owner\'s no is an answer');
  });
});

describe('each item of a spec names the test that fails without it', () => {
  const items = (sees: string, fails: string, approval = 'approved on 2026-12-03') =>
    `# Spec: rest-week\n\nOwner approval: ${approval}\n\n## What the user sees\n${sees}\n\n## When it fails\n${fails}\n\nMap ends it moves: none\n\n## Tests (written first)\n- shows a rest week in grey\n`;
  const fails = (spec: string) => itemTestProblems([['a.md', spec]]).fails;
  it('passes when every item names one; "nothing" and "Nothing can fail: ..." are no items', () => {
    assert.deepEqual(fails(items('- A rest week shows in grey. Test: "shows a rest week in grey"\n- Its days are\n  empty. Test: "a rest week has no runs"', 'nothing')), []);
    assert.deepEqual(fails(items('- A rest week shows in grey. Test: todo items hide when done', '- Nothing can fail: it only reads')), [], 'a real name may start with "todo"');
    assert.deepEqual(fails(items('- A. Test: "a"', '"nothing"')), [], 'the template\'s answer with its quotes');
    assert.deepEqual(fails(items('- A. Test: "a"\n- It shows on the plan. Test: walk plan-a-loop\n- It is grey. Test: owner tries it', 'nothing')), [], 'a screen item checked by a walk or by the owner');
    assert.deepEqual(fails(items('- A. Test: "a"', '| What goes wrong | Code | Test |\n|---|---|---|\n| past week | PAST | refuses a past week |')), [], 'a table is no paragraph');
  });
  it('refuses each item with no test, with its line: none at all, a placeholder or a word for no name yet', () => {
    assert.deepEqual(fails(items('- A rest week shows in grey. Test: "shows a rest week in grey"\n- The total drops', '- None of the past weeks can be edited: code PAST')), [
      'workflow/specs/a.md:7: "The total drops" names no test: end it with Test: "<the test that fails without it>", Test: walk <name> or Test: owner tries it',
      'workflow/specs/a.md:10: "None of the past weeks can be edited: code PAST" names no test: end it with Test: "<the test that fails without it>", Test: walk <name> or Test: owner tries it']);
    for (const filler of ['"<the test that fails without it>"', 'TBD', 'none yet', '?', '"todo"', 'walk <name>', 'walk']) assert.equal(fails(items('- A. Test: "a"', `- B. Test: ${filler}`)).length, 1, filler);
    assert.equal(fails(items('- A. Tests: "a", "b"', '- B. test: "b"')).length, 0, '"Tests:" with several, and a small t, name tests too');
    assert.equal(fails(items('- A. Test: "a"', '- Nothing is saved when the network drops, code OFFLINE')).length, 1, 'a failure that starts with "Nothing" is an item');
  });
  it('refuses items written as a paragraph, and reads a heading with words after it', () => {
    assert.match(fails(items('A rest week shows in grey and its total drops.', '- A past week is refused. Test: "refuses a past week"'))[0], /"What the user sees" is a paragraph/);
    const heading = items('- A. Test: "a"', '').replace('## When it fails\n', '### When it fails (and its codes)\n- Refused, code PAST\n');
    assert.match(fails(heading)[0] ?? '', /"Refused, code PAST" names no test/);
  });
  it('only advises a spec where no item names a test (written before, or a short one), and leaves one not approved alone', () => {
    for (const old of [items('- A rest week shows in grey', '- A past week is refused'), items('A rest week shows in grey.', 'A past week is refused.')]) {
      const r = itemTestProblems([['a.md', old]]);
      assert.deepEqual(r.fails, []);
      assert.match(r.advice[0], /^advice: workflow\/specs\/a\.md: its items name no test/);
    }
    assert.deepEqual(itemTestProblems([['a.md', items('- x. Test: "y"\n- z', '', 'not yet')]]), { fails: [], advice: [] });
  });
  it('at /ship, names each test and walk the spec names that is not there; the owner trying it is not looked for', () => {
    const spec = items('- Grey. Test: "shows a rest week in grey" in tests/plan.test.ts\n- On the plan. Test: walk plan-a-loop\n- Its words. Test: owner tries it', '- Past. Test: "refuses a past week"\n- Gone. Test: walk trips');
    const testTexts = ["it('shows a rest week in grey', () => {});", "it('refuses a past week', () => {});"];
    assert.deepEqual(missingTests([['a.md', spec]], { testTexts, walks: new Set(['plan-a-loop', 'trips']) }), []);
    assert.deepEqual(missingTests([['a.md', spec]], { testTexts: [testTexts[0], 'def test_refuses_a_past_week():'], walks: new Set(['plan-a-loop', 'trips']) }), [], 'a Python name');
    const quoted = items('- Km. Test: "shows `km` on the total"\n- Map. Test: walk "trips"', 'nothing');
    assert.deepEqual(missingTests([['a.md', quoted]], { testTexts: ["it('shows the total', () => {});"], walks: new Set() }).map((l) => l.split(': Test: ')[1].slice(0, 20)),
      ['"shows `km` on the t', 'walk trips names no '], 'the whole quoted name, and a quoted walk');
    const words = items("- A. Test: 'the user's plan' (the owner's case)\n- B. Test: \"the user’s week\"\n- C. Test: the owner tries it on the phone", 'nothing');
    assert.deepEqual(missingTests([['a.md', words]], { testTexts: ["it('the user\\'s plan'); it(\"the user's week\");"], walks: new Set() }), [], 'apostrophes, and the owner by hand');
    assert.deepEqual(missingTests([['a.md', spec]], { testTexts: testTexts.slice(0, 1), walks: new Set(['plan-a-loop']) }), [
      'workflow/specs/a.md:11: Test: "refuses a past week" is in no test file: write it, or put the name of the test that checks it',
      'workflow/specs/a.md:12: Test: walk trips names no walk: tests/smoke/trips.json is not there']);
    const walked = (trips: 'walked' | 'later' | 'off') => missingTests([['a.md', spec]], { testTexts, walks: new Map([['plan-a-loop', 'walked'], ['trips', trips]]) }).join('\n');
    assert.equal(walked('walked'), '');
    assert.match(walked('off'), /^workflow\/specs\/a\.md:12: Test: walk trips is not walked in a prototype: mark it "critical": true/, 'a walk nothing runs checks nothing');
    assert.match(walked('later'), /walk trips is critical, but past the five a prototype walks: take the mark off one/);
  });

});
