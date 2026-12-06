# Cleaning up a test suite

Read when `/retro` says the tests grow faster than the app, `npm run health` lists tests that read the source, the suite passes
its time budget, or the owner asks for a clean-up. Tests check what the app does; the gate checks how the code is shaped. A clean-up moves each test to the
side it belongs on and says each thing once.

## The cards
- **One refactor card per step below, and per area** (a feature or a screen, as the board's areas cut them): no app behaviour
  changes, and the same tests pass before and after.
- **Before and after, on every card**: `npm run coverage` and `npm test`. Done only when every test passes, the share of lines
  run is not lower, and no source file goes from "a test runs it" to "nothing runs it".
- **The card's report**: tests, files, lines and coverage before and after, and each dropped test with the test that still
  catches its mistake (`phone-deck-swipe:59 -> link-web:179`).
- A test found wrong on the way (one that can never fail) is fixed in the same card, and the report says so.

## The steps, in this order
1. **Tests that read the source become gate rules or go** (`npm run health`, *tests that read the source as text*). For each:
   - the gate already checks it (`size`, import circles, a layer rule it has): delete the test;
   - the gate can say it: move it into `workflow/config/rules.json` (`boundaries`, with `"reach": true` for "not through other
     files either"; `ratchets` for a pattern that may not come back; `size.include` naming `.tsx` or `.css`), then **break it
     on purpose once**: plant the forbidden import or pattern, see the gate fail and name it, take it out;
   - the gate cannot say it yet: keep the test, and name it as a kit wish in the report.
   A new ratchet takes today's count as its baseline; the chain a reach rule names skips imports only for types.
2. **Small files merge by feature.** List the area's test files with their tests and lines; group them by what the user sees;
   one file per group, named after it (`phone-card.test.ts`), never after a card. Aim for a third of the files.
3. **Look-alike tests become one test over a list of cases**, each case with its own words.
4. **Each thing is said once**: drop a test another file already makes, a whole-sentence assert (check the fact in it: the
   number, the unit, the day), and a line that only pins a number nobody decided.
5. **Repeated set-up moves to one helper** (`tests/fakes.ts`, `tests/clock.ts`), never a copy per file.

What it gave once: 85 tests that read the source, 69 gone (the gate checked them already) and 16 made gate rules; 19 phone
test files with 94 tests made 4 files with 82, coverage 86.9% before and after.
