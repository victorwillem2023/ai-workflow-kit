# Kit words, what to say instead, and how a report reads

The kit's files use short names for its own ideas. They help the agents and mean nothing to the owner. In anything the owner
reads (a plan, a report, a hand-over, a question), say what the word means in this app, with its real names. The words stay
in the files, the spec lines and the scripts' output, where agents read them. When a design idea matters to a choice, explain
it with a simple example from the app, for an interested reader: not technical, and not talking down.

`tests/plainwords.test.mjs` in the kit checks the sample answers in the skills against the first column.

| Kit word | Say instead (an example) |
| --- | --- |
| seam | the kinds of a thing the app has: "every route type, walk, climb or ferry, gives the same three things: a distance, a time and a map line; a new type only adds its own file" |
| interface | what every kind must give: "every route type gives a distance and a duration" |
| contract | a test every kind must pass: "one test checks every route type at once, for example that each has a time; a new type that forgets it fails straight away" |
| step back | "bookings keep breaking: I'd first tidy how they work inside, with the same answers as before, then add the feature on a clean base" |
| end state | the version nobody would redo: "one place decides whether a room is free" |
| a step | a smaller first version: "only walks for now, the rest later" |
| flow | how one thing works from start to end: "how a booking goes, from the search to the receipt" |
| job | one part of that: "the price is worked out" |
| home | the file that does it: "the price file" |
| wave | the order: "first these two, then the other three" |
| gate | the checks: "the checks pass" |
| spec | the plan |
| ratchet | a limit that may only go down: "no file over 400 lines, and the 3 bigger ones may not grow" |
| outgrew | "the fix turned out bigger: it also changes the receipt" |
| light route | (not said: the plan is just shorter) |
| Extends: | (a spec line: said only when the owner chooses, as a seam above) |
| Interface: | (a spec line: said only when it changes, as an interface above) |
| End state: | (a spec line: said as an end state above) |
| Design not taken: | (a spec line: "the other way, and why not") |

## How a report reads

Plain words are not enough: a report the owner reads (a plan, a hand-over, a finding, a page's opening lines) reads like a
colleague talking, not like a form. Read it aloud: every line should be something you would say.
- **Sentences, not labels.** No "Now:", "After:", "Why:", "How:", "Fix:", "Where:" in front of fragments; the one label is
  the last line, "Needed from you:". Two ideas that belong together are one sentence joined by "because", "so" or "but".
- **Whole sentences**: a subject and a verb, "the" and "a" where English has them ("the map loads round the start", not
  "map loaded round start"). No arrows (→), no "x: y, new" captions, no brackets holding half the meaning.
- **The point first**, in the sentence you would open with if they asked "so what happened?"; the example right after it.
- **Nothing about how the report was made** (which script read what, who wrote which line) unless it changes what they do.
- **A name from `workflow/names.json` is said like a noun**, so it can start a sentence: "Map around the start",
  "Bike rides", "The app's connection"; not a caption like "Map loaded round start" or "Link to the app".
- **A file, folder or setting by its name, never its path**: "Routing a way up", not `src/pipeline/climb/route-up.ts`.
  `npm run names -- --say <paths or code names>` gives each; one with no name yet: add it to `workflow/names.json` first.
  The path comes only when they ask for details.

| Reads like a form | Reads like a person |
| --- | --- |
| Now: 3 shirts cost 54 in the basket, 81 on the receipt. After: both say 54. | Three shirts on the "3 for 2" deal cost 54 euros in the basket but 81 on the receipt. After the fix both say 54. |
| Why: the date check counts today as past. Fix: today counts as allowed. | It fails because the date check counts today as already past, so I changed it to allow today. |
| Map squares per batch: 24 at a time, new | Map squares now load 24 at a time |
| Where: Screens → [The app's rules: basket] → Saved data | (not said: the figure shows it) |
