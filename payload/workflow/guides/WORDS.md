# Kit words, and what to say instead

The kit's files use short names for its own ideas. They help the agents and mean nothing to the owner. In anything the owner
reads (a plan, a report, a hand-over, a question), say what the word means in this app, with its real names. The words stay
in the files, the spec lines and the scripts' output, where agents read them.

`tests/plainwords.test.mjs` in the kit checks the sample answers in the skills against the first column.

| Kit word | Say instead (an example) |
| --- | --- |
| seam | the kinds of a thing the app has: "the route types (walk, climb, ferry)" |
| interface | what every kind must give: "every route type gives a distance and a duration" |
| contract | a test every kind must pass: "a test that every route type has a duration" |
| step back | "bookings keep breaking: I'd clean that part up first, about one session" |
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
