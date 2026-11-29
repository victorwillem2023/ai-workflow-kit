---
name: work
description: Work on one {{PROJECT}} board card from start to finish ("work on card 42 today"), or a batch of bugs in one go ("/work bugs"): reads the card, picks the route from its type label (ui goes to /ui; feature, bug, workflow here), plans and stops for a yes, builds in a session folder, stops while the owner tries it, and ships only when the owner says done. Run from the main folder.
model: opus
---

# /work <card number>  or  /work (no number: what to build next)

This is the one entry for a card. `/spec`, `/build` and `/ship` do the steps underneath; this skill says which one runs, in
what order, and where to stop and wait for the owner. Run it from the main folder, in a fresh chat. Never commit before the
owner says done.

## 0. What waits from outside

1. `node workflow/scripts/session.mjs --sync`: brings in what was merged on GitHub, when nothing in the main folder is in the way.
2. `npm run updates -- --short`: one line about Dependabot's security alerts and updates.
   - A **security alert**: say it first, in plain words, and ask whether to deal with it before the card.
   - An update that **needs the owner** (its "to look at" part): name it in one line and go on.
   - Updates that merge by themselves, or nothing waits: say nothing about it.

**No card number given**: run `npm run board -- --next 3`. Offer its `today:` line first (the free room filled: one
`/work a b c`, with what waits after it), then the three cards one line each with its reason; the owner picks. The order is the script's (what nothing holds back first, then
worth). Pass on its notes about cards
with no value label, or issues waiting off the board (`npm run board -- --inbox`), in one line. Never read the whole board.
While a goal or focus is picked (its `goal:` or `focus:` line), those three are its cards: say the line. A `together, ...`
line is an offer of its own: cards that go in one session, one after another, or side by side.

**A card number outside the picked focus** (`npm run board -- --focus` lists the block's cards): go on; the owner chose it. Never add it to the block yourself.

## 1. Read the card

`npm run board -- --show <n>`. Never read the whole board. Then check, in this order:

- **Closed, or in *Done***: say so and stop.
- **Someone else's** (assigned to another person, or in *In progress* with their session): say so and stop. In a team, take
  a card before starting it (`workflow/guides/TEAM.md`, *Two people on one board*).
- **In *Blocked***: say the reason (the last "Blocked:" comment) and ask whether it is unblocked before going on.
- **To sort** (it waits for the owner's yes), and nothing above stopped it: picking it is the yes. `npm run board --
  --accept <n>`, and go on.
- **No type label, or more than one**: ask which of `ui`, `feature`, `bug`, `workflow` or `spike` it is, with your
  recommendation. After the owner's yes, add it: `gh issue edit <n> --repo <board.repo> --add-label <type>`. **No effort
  label** (when the board has them): set your own estimate, no question: `npm run board -- --rate <n> effort <small|medium|large>`.
- **It changes old code that has no tests** (the gate's *untested* list): the plan starts with tests that pin down what the
  code does today (`workflow/guides/TAKEOVER.md`, *2. A test before the first change*).
- **A `step back:`, `code:` or `flow:` line** (`--show` prints them under the address). `step back:`: the part keeps
  coming back, and that is a stop: the plan's first point is the reshape (in a prototype the short round,
  `/anatomy <part> short`), and the fix waits for it. Only the owner's own reason lets the fix go first: `npm run board --
  --skip-step-back <n> "<their words>"`, then plan the fix; never propose the skip yourself. `code:`: a file the card
  will likely change is costly or keeps coming back; say so in one sentence with what the plan does: reshape or test first when that fits the
  card, else a card of its own this one depends on (`/spec` step 2); a card the line names as that work goes first. `flow:`: every plan, the light route too, names the step of that flow it changes (its job on the page); "no page
  yet": its first step writes the page as the code is now, from the skeleton the line names (about 15 minutes, once per
  flow).
- **What it needs first**: `npm run board -- --graph` shows the tree built from the cards' "Depends on:" lines (with a goal
  picked, `--plan` shows its waves: a card in a later wave waits for the wave before it). For each open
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

The type label picks the route (area labels do not); the card's size how deep the plan goes.

**How the plan reads**: the owner reads it in a minute and answers in a word, with no kit words (`workflow/guides/WORDS.md`). A step back (step 1) comes first, said as "<part> keeps breaking: I'd clean it up first" and what that means here, then the fix;
several cards: their order, one line. What else step 1 found (a `code:` line, tests first, a page to write) is one
line above the card's seven.
Then per card, seven short lines:
1. **Now**: what goes wrong, as the user sees it, with one real example (a feature: what the user cannot do yet; a
   workflow card: what the owner runs into).
2. **After**: the same example once it is built.
3. **How**: the cause as far as it is known, and the fix, in a sentence or two in the owner's words. A rule decided in two
   places: both, how they differ, and the one place it moves to.
4. **Proof**: the test, said as that example.
5. **Size**, and the other way with your pick.
6. **Fits**: whether it fits how the app is built, and what it means later, from the picture's facts (a part that keeps
   changing, a new link between parts, a new kind of thing), with a simple example.
7. **Picture**: `npm run picture -- <topic>` (no spec: `--files a,b`) and its link; then the only words in code: the file
   where the rule lives, and what moves there; with a `flow:` line, the step of that flow it changes.

Then one line, "Needed from you:", with the questions, numbered when there are several, each answered by yes, no
or a letter. What is fine or holds nothing back (nothing from outside,
a card it needs that is built) is not written. The rest from the code (lines, numbers, files) goes in the spec, or comes on "details".

> **#42: the receipt shows a different total than the basket** (small bug)
> Now: a basket of 3 shirts says 54 euros with the "3 for 2" deal; the receipt says 81.
> After: both say 54.
> How: the receipt adds up the prices itself and never sees the deal; it will use the basket's total.
> Proof: a test buys 3 shirts and checks that the receipt says 54.
> Small. Other way: teach the receipt the deal too; quicker, but the next deal breaks it again. I'd do the first.
> Fits: yes, the order page already works this way; the next deal shows on both by itself.
> Picture: http://127.0.0.1:8786/change/receipt-total (`basketTotal`, src/core/basket.ts)
> Needed from you: a yes to this fix.

Every plan picks the end state over a step, as `/spec` says. A way the card names is the owner's first thought: say a
better one you see, and the owner picks. Work on how something moves or feels (gestures, scrolling, animation, loading) starts from
the best known way: `workflow/guides/SCREENS.md`, *Feel*.

- **`feature` or `workflow`**: run `/spec <n>`, the plan with its tests named. A `workflow` card changes nothing in the app,
  so its spec says "none" under what the user sees and names the workflow files and docs instead. The spec's "Card stays open
  after this spec" line says whether the card is only partly done (then `/ship` finishes with `--partial`).
- **The light route**, for a `feature` or `workflow` card too small to need a spec: `npm run levels -- --needs spec <its
  effort>` says no, and it adds no endpoint, screen, outside host or sensitive file. No spec file: the plan as above, in the
  chat, its Where line naming the files. On the yes, go on as for a small bug (step 3).
- **`bug`**: the plan as above: the failing test that will show it is its proof (the test's name says what
  the app should do). A fix that reaches several areas or a shared type: run `/spec <n>` instead.
- **`ui`**: run `/ui <n>` and follow it instead of steps 2 to 5 here. It draws the board and stops for the owner's pick, then
  builds in a new chat (`/ui <n>` again, in the session folder, no `/build`), runs the feedback rounds there, and ends with
  `/ship` when the owner says done. A card of another type that turns out to need a new screen: ask to relabel it `ui`, or
  to split it, before going on.
- **`spike`**: run `/spike <n>` and follow it instead: a throwaway try with a time limit, no spec, tests or gate, ending in a
  decision note. A `feature` card for an idea nobody has tried yet: offer a spike first, in one line. One that names a part
  to prove, or with a `feel:` line under it: the first step is the spike (say so in one line; the owner may
  still say build).

On the owner's yes, move the card to *Ready* (`/spec` does this itself).

- **A card with a spec stops here.** Tell the owner to open a new chat in the main folder and type `/build <topic>`. The spec
  carries everything the build needs, and a new chat does not carry all that the planning read into every feedback round.
  With `"orchestrator": "orca"` (`session` in `workflow/config.json`), offer to open it for them, after `--room`:
  `node workflow/scripts/session.mjs <topic> --card <n> --start "/build <topic>"` (the new chat, in the session's own terminal).
- **A small bug without a spec** goes on in this chat.

## 3. Build in a session folder, tests first

**Room to start**: `npm run board -- --room`. When it prints STOP, stop here: name the work in progress in one line each and ask which to finish or park first (park: `--move <n> "Ready"`). A card already
*In progress* needs no room.

- **With a spec**: `/build <topic>`, in the new chat. Steps 3 to 5 then happen there.
- **A small bug**: `node workflow/scripts/session.mjs <topic> --card <n>` (it moves the card to *In progress*). In that folder, write the failing test, run it and see it
  fail, make the fix, and run `npm run gate`, fixing what it names, until it passes. An `outgrew:` line: stop, say in five
  lines what the fix became (what the user sees, the end state, what it removed) and wait for a yes; no spec after the fact. A test that fails with nothing changed
  under it is flaky: report it with its output, and never run the gate again hoping it turns green.
- **Several bugs at once** (`/work bugs`, or `/work 12 14 15` when all are bugs): the open `bug` cards (`gh issue list --repo
  <board.repo> --label bug --state open --json number`) go in one session only where `npm run board -- --together <n,m,...>`
  puts them there (one place, at most three), offered for a yes; the others get their own.
  - One session: topic `bugs-<date>`, with `--card 12,14,15`.
  - Each bug first becomes one failing test row: a case in the test file that already holds its kind, never a test file per bug.
  - Then the fixes, one gate, and one commit that closes every card.
  - In a prototype, a bug that breaks no core flow is not fixed. The core flows are the app map's ends; with no app map, what
    the owner named first in `docs/PRODUCT.md`. Mark it weak on the map, or leave its card in Backlog, and say so in one line.

## 4. Stop while the owner tries it

Hand it over as `.claude/skills/build/try-it.md` says (the link or a try command, with the owner's own numbers). First
`node workflow/scripts/session.mjs --handover <topic>`: main comes in (a clash shows now; settle it, run it again) and the card
moves to *Waiting for your check*. Feedback goes to whoever built it (`/build` step 6). "continue" or "ok" is not "done": ask.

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
