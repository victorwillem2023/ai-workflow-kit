# Kit words, and what to say instead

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
