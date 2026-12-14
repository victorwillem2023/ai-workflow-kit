# Kit words, what to say instead, and how a report reads

Keep kit terms in files, specs and tool output. In plans, reports and questions, use the app's own names.
Explain design choices with a simple example from the app.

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

Read the report aloud. Write as you would speak to a colleague.
- **Sentences, not labels.** No "Now:", "After:", "Why:", "How:", "Fix:", "Where:" in front of fragments; the one label is
  the last line, "Needed from you:". Two ideas that belong together are one sentence joined by "because", "so" or "but".
- **Whole sentences**: a subject and a verb, "the" and "a" where English has them ("the map loads round the start", not
  "map loaded round start"). No arrows (→), no "x: y, new" captions, no brackets holding half the meaning.
- **Say each fact once.** Keep the graph or table. Use prose for a consequence, a risk or a decision it leaves open.
  Ask once, in the picker when available. After an edit, highlight what changed and keep any required approvals.
- **Match the decision.** A routine result needs one example and the next step. For a risk or trade-off, add the consequence and your recommendation. Keep warnings and approvals at every size.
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

## Reply level

`replies` in `workflow/levels.json` sets chat detail (override per turn with `"plain"`, `"technical"`, or `"detailed"`). Technical specifics still go into the saved GitHub card plan for the builder.

- **`plain`** *(default)*: Everyday language, one app example, what changes, any risk/trade-off, `Needed from you:`. No file paths, symbol dumps, or test filenames; ≤ 120 words (`"details"` expands).
- **`technical`**: Short plain-English lead, then touched files, key symbols, and concrete pass/fail tests.
- **`detailed`**: Full walkthrough — behaviour, edge cases, files, tests, trade-offs, and rejected options (no 120-word cap).
