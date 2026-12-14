# /build: several topics, or one card in work packages

Read by `/build` only for `/build a b c`, or when an approved plan splits into two or more *Work packages*. Steps 1 to 4 of `SKILL.md` still hold; this says what changes.

## One plan with work packages

One topic is built by several builders in the same session folder.

1. **Do steps 1 and 2 once.** Merge any package overlapping another's files or under ~300 changed lines into its neighbour (say so). Never invent new packages here.
2. **Waves.** Wave 1 runs every package with no `after:`; dependent packages run in later waves (at most 3 builders per wave, launched in one turn, named `build-<topic>-<package>`).
3. **Add to each builder's prompt (step 3):**
   > You own only these files: `<list>`. Edit no other file; report if you need one. Check with `npm run gate -- --only <your files>`, never full `npm run gate`, and do not edit shared files unless your package owns them.
4. **After the last wave**, apply shared-file edits, run `npm run gate` once, fix seams, and hand over one combined summary (step 4). Route feedback to the package's builder; `/ship <topic>` as usual.

## Several topics at once (`/build a b c`)

1. **Load every approved plan** (step 1 per topic via `npm run board -- --plan-show <n>` or a legacy spec). Skip any card missing an approved plan or with open owner questions.
2. **Overlap check:** compare touched files (`Touches:` on each card). Ignore shared files (rebased at `--finish`). Topics overlapping an earlier one wait until the first ships.
3. **WIP cap:** start at most the remaining free slots reported by `npm run board -- --room` (total in progress ≤ `board.wip`). Remaining topics wait until one ships.
4. **Start & build:** run step 2 for each starting topic (own worktree + port), then spawn all builder subagents in one turn (step 3).
5. **Hand over & finish:** hand over each topic per `try-it.md`, route feedback to the matching builder, and run `/ship <topic>` one topic at a time on done. `ui` cards follow `/ui` until their variant is picked.
