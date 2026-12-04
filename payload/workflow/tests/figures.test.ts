// The values a change moved, read from the code for the change page's figures (lib/figures.mjs): each top-level setting
// before and after, its unit from its name, its title from the comment over it; and a near miss that must read nothing.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { figureTitle, numbersNotRead, sayValue, settingsOf, unitOf, valueOf, valuePairs } from '../../workflow/tools/lib/figures.mjs';

describe('the values a change moved', () => {
  it('reads a setting before and after, with its unit and the comment over it', () => {
    const was = '/** How long the start must stay the same before its map loads, ms: a pause. */\nexport const WAIT_MS = 1500;\nconst KEEP = 3;\n';
    const now = '/** How long the start must stay the same before its map loads, ms: a pause. */\nexport const WAIT_MS = 600;\nconst KEEP = 3;\n// A third of the length\nconst SHARE = 1 / 3;\nconst KEEP_MS = 10 * 60 * 1000;\n';
    const pairs = valuePairs([{ id: 'n1', path: 'src/a.ts', was, now }]);
    assert.deepEqual(pairs.map((p) => [p.name, p.was, p.now]), [['WAIT_MS', 1500, 600], ['SHARE', undefined, 1 / 3], ['KEEP_MS', undefined, 600000]], 'a value that stayed is left out');
    assert.deepEqual(pairs.map((p) => sayValue(p.now, p.unit)), ['0.6 s', 'one third', '10 min']);
    assert.equal(sayValue(10_000, 'm'), '10 km');
    assert.equal(figureTitle(pairs[0]), 'How long the start must stay the same before its map loads');
    assert.equal(figureTitle(pairs[1]), 'A third of the length');
    assert.equal(figureTitle(pairs[2]), 'Keep', 'no comment: its name in words, without its unit');
    assert.equal(figureTitle(pairs[0], new Map([['WAIT_MS', 'When it starts']])), 'When it starts', "the builder's name wins");
  });
  it('reads nothing that only looks like a setting', () => {
    const text = 'function f() {\n  const WAIT_MS = 600;\n}\nconst waitMs = 600;\nconst LIMIT = Math.max(1, 2);\nconst NAMES = [1, 2];\nconst SPEED = BASE * 2;\n';
    assert.equal(settingsOf(text).size, 0, 'inside a function, a small name, a call, a list or a name in the sum: none is read');
    assert.equal(valueOf('1 + process.exit()'), undefined, 'nothing is run');
    assert.equal(valueOf("'fast'"), 'fast');
    assert.equal(settingsOf("export const API_URL = 'https://a.example'; // where\n").get('API_URL')?.value, 'https://a.example', 'a text with // in it is one value');
    assert.equal(settingsOf('// The deal: three for two (card #4).\n// How many you pay for\nexport const PAID = 2;\n').get('PAID')?.doc, 'How many you pay for', "the file's opening words over it are not its comment");
    assert.equal(settingsOf('// Settings for the deal\n// How many you pay for\nexport const PAID = 2;\n').get('PAID')?.doc, 'How many you pay for', 'a comment that opens the file is the file\'s');
    assert.equal(settingsOf('const x = f(); /* a */\nexport const LIMIT = 5;\n').get('LIMIT')?.doc, '', 'code that ends in a comment is no comment');
    assert.equal(unitOf('ZOOM_MIN'), '', 'ZOOM_MIN is a minimum, not minutes');
    assert.equal(settingsOf('// How long the start must stay the same\n// before its map loads, in ms.\nexport const WAIT_MS = 600;\n').get('WAIT_MS')?.doc, 'How long the start must stay the same before its map loads', 'a sentence wrapped over two lines is kept whole');
  });
  it('says the numbers a card states that no moved value holds', () => {
    const pairs = valuePairs([{ id: 'n1', path: 'a.ts', was: 'const WAIT_MS = 1500;', now: 'const WAIT_MS = 600;' }]);
    assert.deepEqual(numbersNotRead('It waited 1.5 seconds, now 0.6, for 3 letters, 2 taps, 0 errors.', pairs), ['3', '2', '0'], 'a whole number is checked exactly');
    const steps = valuePairs([{ id: 'n1', path: 'a.ts', was: 'const GOAL_STEPS = 10000;', now: 'const GOAL_STEPS = 12500;' }]);
    assert.deepEqual(numbersNotRead('Now 12 500 steps, was 10,000.', steps), [], 'a number written as the page writes it is one number');
    const odd = valuePairs([{ id: 'n1', path: 'a.ts', was: 'const WAIT_MS = 1000;\nconst SHARE = 1 / 2;', now: 'const WAIT_MS = 1234;\nconst SHARE = 1 / 3;' }]);
    assert.deepEqual(numbersNotRead('It waits 1.23 seconds for 33% of it.', odd), [], 'a number as rounded as the page shows it');
  });
});
