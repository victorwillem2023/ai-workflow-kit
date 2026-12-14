---
name: work
description: Work one board card from start to finish ("/work 42", "work on card 42", "/work bugs"): a plan for a yes, the build, the owner tries it, ship on done.
model: opus
---

# /work <card number>  or  /work (no number: what to build next)

This is the one entry for a card. `/spec`, `/build` and `/ship` do the steps underneath; this skill says which one runs, in
what order, and where to stop and wait for the owner. Run it from the main folder, in a fresh chat. Never commit before the
owner says done.

## 0. What waits from outside

In one command: `node workflow/scripts/session.mjs --sync; npm run updates -- --short` (what was merged on GitHub comes
in, then one line about Dependabot's security alerts and updates).
- A **security alert**: say it first, in plain words, and ask whether to deal with it before the card.
- An update that **needs the owner** (its "to look at" part): name it in one line and go on.
- Updates that merge by themselves, or nothing waits: say nothing about it.

**No card number given**: run `npm run board -- --next 3`. Show the full figure once, including sessions and pairings.
Ask which card or session to start. Add a reason only where it helps the owner choose between the top three. Pass on its notes about cards
with no value label, or issues waiting off the board (`npm run board -- --inbox`), in one line. Never read the whole board.
Respect the selected focus. If there is no figure, use the ranked choices or explain what blocks them.

**A card number outside the picked focus** (`npm run board -- --focus` lists the block's cards): go on; the owner chose it. Never add it to the block yourself.

## 1. Read the card

`npm run board -- --show <n> --spots`. Never read the whole board. Then check, in this order:

- **Closed, or in *Done***: say so and stop.
- **Someone else's** (assigned to another person, or in *In progress* with their session): say so and stop. In a team, take
  a card before starting it (`workflow/guides/TEAM.md`, *Two people on one board*).
- **Already started locally**: check `node workflow/scripts/session.mjs --resume --card <n>` before creating a session. Reuse a matching folder after checking ownership, spec, conflicts and pending feedback. Respect pending approval and checks. Never reset local work.
- **In *Blocked***: say the reason (the last "Blocked:" comment) and ask whether it is unblocked before going on.
- **To sort** (it waits for the owner's yes), and nothing above stopped it: picking it is the yes. `npm run board --
  --accept <n>`, and go on.
- **Missing or conflicting types**: infer the route from the requested outcome. Ask only if plausible routes change what gets built. Include any label correction in the plan and apply it only on approval. **No effort
  label** (when the board has them): set your own estimate, no question: `npm run board -- --rate <n> effort <small|medium|large>`.
- **It changes old code that has no tests** (the gate's *untested* list): the plan starts with tests that pin down what the
  code does today (`workflow/guides/TAKEOVER.md`, *2. A test before the first change*).
- **Inspect flagged code now** (`step back:` or `code:`). Use the recent changes from `--spots`, then trace the actual rule,
  callers and tests. Do this once per part without asking permission to investigate. Never split on edit count alone.
  When the same design flaw explains the failures, lead with a failing example and a concrete reshape before the fix:
  what moves where, which duplicate goes away and which callers change. Reuse an existing clean-up card.
  If the design holds, say why in one sentence and include the targeted test. Only after the owner approves that
  plan, record the kept shape with `npm run anatomy -- --kept "<part>"`. Respect an existing explicit skip.
  Ask once about the whole plan. Never create a separate card or change code without approval.
- `flow:`: every plan, the light route too, names the step of that flow it changes (its job on the page); "no page
  yet": its first step writes the page as the code is now, from the skeleton the line names (about 15 minutes, once per
  flow).
- **What it needs first**: the `needs first:` line of `--show` (with a goal picked, `--plan` shows its waves). For each open
  card this one waits for, pick the earliest way that keeps the owner's work flowing (the rules: `.claude/skills/work/together.md`):
  - That card is **built** (in *Waiting for your check*, or its session is done): start this one on top of it
    (`--on <its topic>`), so nothing waits for its commit on main.
  - That card is **planned or being built, and close to this one** (small, the same files, or this one only makes sense with
    it): offer to **combine** them: one session, one spec, one commit for both cards.
  - **Otherwise**: say which card it waits for and offer that one instead (`/work <that one>`). Start this one only if the
    owner says so, knowing what is missing.

  If the plan turns out to need another card first (it stores data, and sign-in is not built yet), stop and say so
  before choosing any stand-in. Propose writing the dependency down (`npm run board -- --depends <n> <m>`) and doing that card
  first. A stand-in (a fake sign-in) is the owner's choice, offered as one, never the default. Every
  dependency found this way goes on the card, so the next ranking knows it.

## 2. Plan by type, then stop for a yes

**With a module map** (`npm run arch` lists one): the plan says in a sentence that the change fits it (`npm run arch -- --where <file>`
for each file it adds or changes), or that it needs a change to the map first: then `npm run arch -- --propose`, and the card waits for the owner's answer.

The type label picks the route (area labels do not); the card's size how deep the plan goes.

**How the plan reads**: the owner reads it in half a minute and answers in a word: at most 120 words, in whole sentences that run on like a colleague explaining it, no labels in front of fragments and no kit words (`workflow/guides/WORDS.md`, *How a report reads*). A warranted reshape comes first, with the example it prevents. Leave the diagnostic figure out unless requested.
For a straightforward change with one clear fix, use two sentences covering the example, fix and the concrete case the test checks (what passes and what fails), then ask for approval. Keep any supplied change figure. For multiple cards give their order once. For a reshape, risk or real trade-off include the following:
1. what goes wrong, as the user sees it, with one real example (a feature: what the user cannot do yet; a workflow card:
   what the owner runs into);
2. the same example once it is built, and that a test checks it;
3. the cause as far as it is known, and the fix, in the owner's words, joined by "because" and "so". A rule decided in two
   places: both, how they differ, and the one place it moves to. The only words in code: the file where the rule lives;
   with a `flow:` line, the step of that flow it changes;
4. its size. Decide reversible implementation details yourself. Offer alternatives only for a material difference in behaviour, scope, cost or risk;
5. only if it adds structure or a warning, the figure `npm run picture -- <topic>` prints (`figure:` to `end of figure`), as it is, in a code block: the parts it
   reaches are not said again in words. Only when it says Watch: what that means later, with a simple example.

Then one line, "Needed from you:", with the questions, numbered when there are several, each answered by yes, no
or a letter. What is fine or holds nothing back (nothing from outside, a card it needs that is built) is not written.
Commands, paths, lists, the test's steps and numbers from the code go in the spec, or come on "details".

> **#42: the receipt shows a different total than the basket** (small bug)
> Three shirts on the "3 for 2" deal cost 54 euros in the basket but 81 on the receipt. That happens because the receipt
> adds up the prices itself and never sees the deal. I'd have it use the basket's total (in basket.ts), so both say 54,
> and test the deal on both screens.
> Needed from you: a yes to this fix.

Every plan picks the end state over a step, as `/spec` says. A way the card names is the owner's first thought: say a
better one you see, and the owner picks. Work on how something moves or feels (gestures, scrolling, animation, loading) starts from
the best known way: `workflow/guides/SCREENS.md`, *Feel*.

- **`feature`, `refactor` or `workflow`**: run `/spec <n>`, the plan with its tests named. A `refactor` or `workflow` card
  changes nothing the user sees: its spec says "none" there and names the files and docs instead. The spec's "Card stays open
  after this spec" line says whether the card is only partly done (then `/ship` finishes with `--partial`).
- **The light route**, for such a card too small to need a spec: `npm run levels -- --needs spec <its
  effort>` says no, and it adds no endpoint, screen, outside host or sensitive file. No spec file: the plan as above, in the
  chat; `npm run picture -- <topic> --files a,b` (the files it changes) shows a figure. Include it once only if it adds structure or a warning. On the yes, go on as for a small bug (step 3).
- **`bug`**: the plan as above: the failing test that will show it is its proof (the test's name says what
  the app should do). A fix that reaches several areas or a shared type: run `/spec <n>` instead.
- **`ui`**: follow `/ui <n>` from step 0 for the first Look and the card's draft or mockups. A card of another type that turns out to need a new screen: ask to relabel it `ui`, or
  to split it, before going on.
- **`spike`**: run `/spike <n>` and follow it instead: a throwaway try with a time limit, no spec, tests or gate, ending in a
  decision note. A `feature` card for an idea nobody has tried yet: offer a spike first, in one line. One that names a part
  to prove, or with a `feel:` line under it: the first step is the spike (say so in one line; the owner may
  still say build).

For a plan without a spec, move the card to *Ready* on the owner's yes. With a spec, `/build` records approval.

- **A card with a spec stops here.** Use `/spec`'s closing line once for the plan and `/build <topic>` hand-off. The spec
  carries everything the build needs, and a new chat does not carry all that the planning read into every feedback round.
  With `"orchestrator": "orca"` (`session` in `workflow/config/sessions.json`), include the offer to open it in that same line, after `--room`:
  `node workflow/scripts/session.mjs <topic> --card <n> --start "/build <topic>"` (the new chat, in the session's own terminal).
- **A small bug without a spec** goes on in this chat.

## 3. Build in a session folder, tests first

**Room to start**: `npm run board -- --room`. When it prints STOP, stop here: name the work in progress in one line each and ask which to finish or park first (park: `--move <n> "Ready"`). A card already
*In progress* needs no room.

- **With a spec**: `/build <topic>`, in the new chat. Steps 3 to 5 then happen there.
- **A small bug**: `node workflow/scripts/session.mjs <topic> --card <n>` (it moves the card to *In progress*). In that folder, write the failing test (a row in the file that
  holds its feature, never a new file per bug), run it and see it fail, make the fix, and run `npm run gate`, fixing what it names, until it passes. An `outgrew:` line: stop, say in five
  lines what the fix became (what the user sees, the end state, what it removed) and wait for a yes; no spec after the fact. A test that fails with nothing changed
  under it is flaky: report it with its output, and never run the gate again hoping it turns green.
- **Several bugs at once** (`/work bugs`, or `/work 12 14 15` when all are bugs): the open `bug` cards (`gh issue list --repo
  <board.repo> --label bug --state open --json number`) go in one session only where `npm run board -- --together <n,m,...>`
  puts them there (one place, at most three), offered for a yes; the others get their own.
  - One session: topic `bugs-<date>`, with `--card 12,14,15`.
  - Each bug first becomes its failing test row, as above.
  - Then the fixes, one gate, and one commit that closes every card.
  - In a prototype, a bug that breaks no core flow is not fixed. The core flows are the app map's ends; with no app map, what
    the owner named first in `docs/PRODUCT.md`. Mark it weak on the map, or leave its card in Backlog, and say so in one line.

## 4. Stop while the owner tries it

Hand it over as `.claude/skills/build/try-it.md` says (the link or a try command, with the owner's own numbers). First the brief, then
`node workflow/scripts/session.mjs --handover <topic>`, as try-it.md says at the end of part 2. Feedback goes to whoever built it (`/build` step 6). "continue" or "ok" is not "done": ask.

## 5. Finish only when the owner says done

"commit and push" or "finish it" is done. Then `/ship <topic>`. A small bug without a spec takes the same steps by hand:
`npm run gate:ship`, one commit, `node workflow/scripts/session.mjs --finish <topic>` (it moves the card to *Done*).

## When a card cannot go on

- **It waits for another card**: that is a dependency, not a block. `npm run board -- --depends <n> <m>`: the card stays where
  it is, and `--next` offers it once #m is done. Say so in one line, and stop.
- **It is blocked** (waiting for the owner or an outside service): `npm run board -- --block <n> "waiting for <what>"`. Say so
  in one line, and stop.
- **The board cannot be reached**: say so in one line and carry on; the owner moves the card by hand.

## Several cards (`/work 12 14 15`)

1. Read each card as step 1 says, one `--show` per card. `ui` cards go their own route (`/ui <n>`), not this one.
2. Start from the script's sorting, `npm run board -- --together <n,m,...>` (from the labels, the dependencies and the app
   map), check it against what the cards and the code say as `together.md` says, and show the sorting with the plans:
   - **combined**: one spec, one session, one commit that closes them all;
   - **stacked**: one starts on top of the other (its spec's "Starts on" line);
   - **side by side**: each on its own.
3. Write the specs **one after another in this chat** (shared context is cheaper; never fan `/spec` out). Show each spec, then stop.
4. The owner opens a new chat and types `/build a b c`. Typing it is the yes for each spec; a spec with an open question is
   left out. `/build` checks the specs for overlap, starts at most `board.wip` builders at once (3 when it is not set), and
   gives one summary. Feedback and `/ship` then go one topic at a time.

**This project's own**: when `.claude/project/work.md` exists, read it before you start: it holds this project's own steps and rules for /work, each saying where it goes ("after step 3", "instead of step 5", "always"). Follow it there. It never replaces the owner's yes or "done", the gate, or a sign-off; where it seems to, ask the owner. The kit's updates never write that file (`.claude/project/README.md`).
