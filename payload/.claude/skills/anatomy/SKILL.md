---
name: anatomy
description: Look at how one part of {{PROJECT}}'s code is built, and plan its clean-up ("/anatomy", "/anatomy to-a-top", "/anatomy to-a-top short" for a step back's ten lines, "the code feels taped together", "where does this repeat itself?"): a script lists the flows worst first (a kind spread over shared steps, rules written twice, look-alike functions, fixes); you read one flow, write its jobs in order and where each lives now, mark two homes, flags in shared steps and jobs with no home, write the end state, and propose the clean-up as cards in order for a yes. Never changes code. One flow per round. Run from the main folder.
model: opus
---

# /anatomy  or  /anatomy <flow>  or  /anatomy <part> short

The kit's checks stop new duplication; this goes back over code written before them, one flow at a time. A flow is one path
through the app from what someone asks to what they get (a hike to a top, a checkout). Its **jobs** are the steps it takes in
order, and each job should have **one home**: one file and function. The script finds where that is not so; you read the flow
and say what it should be; the owner decides; the cards do it. Nothing in the code changes in this skill.

## 0. The short round (`short`: the step back in a prototype)

`npm run anatomy -- --short <part>` (the flow, file or area the `step back:` line named): the flow's page, the files that keep
coming back, the last five ships. Read nothing more. Answer in at most ten lines, in the words of the round's chat (step 4): what keeps
breaking, with one example; which job has no home or two, in a sentence (its files on one line); A keep the shape, and what it keeps costing
(the repairs printed); B reshape first, and what that takes (about how many cards). Ask which (AskUserQuestion). Make one card only for the reshape picked (step 4's way); keep makes none.
Then stop: the full round below is for when the owner asks for it.

## 1. Which flow

`npm run anatomy`: the flows, worst first (from `anatomy.flows` in `workflow/config.json`, the app map's kinds, or a kind the
code asks about in several shared steps), each with its files, the shared steps that ask about it, rules written twice,
look-alike functions, fixes in four weeks and its page (`docs/anatomy/<flow>.md`).

- **A flow was named**: take it. Otherwise say the first three in plain words ("Hikes to a top: asked about in 14 shared steps,
  10 fixes in four weeks") and ask which (AskUserQuestion; the worst recommended). The numbers are leads; your reading decides.

## 2. Read the flow, write its shape today

`npm run anatomy -- --flow <name>`: its files, each finding with its file and line. Then read only what the flow runs: start at
its entry (the route, command or screen), follow the calls, `head -5` each file and `grep -n` the functions. Never whole folders.

Write the jobs in order (five to twelve), each with where it lives now (file, function). Mark each job that has:

- **two homes**: the same job done in two places (two ways to route the way up, a rule in two files: the script's repeated
  rules and look-alikes point there);
- **a flag in a shared step**: a step every flow runs that asks whether this is that flow (`if (run.wayUp)` in `select.ts`);
- **no clear home**: the job is done in bits across files that are named for other jobs;
- **a name that says another job**: a file whose name says one job while it does another.

Flags the script does not know yet (properties its shared steps branch on): propose them for `anatomy.flows`
(`"<flow>": { "files": [...], "flags": ["wayUp"] }`), so the next round counts them with no AI.

## 3. The end state

One sentence: how this flow should be built ("one small pipeline in one folder: the top, the ways up, the climb, fitted to one day or several"), then each
job's target home. A job two flows both do is one home both use. It follows the root `CLAUDE.md` rules 13 to 15; name what
has to move or be split first, and what it costs.

## 4. The move plan, as cards

Propose, in this order, each with a title, what it changes, and `Depends on: #<n>` where it needs another:

1. **A before-and-after check first**, when the flow has none: a script that runs the flow's real cases and records their
   results (the project's own `measure:<flow>`, writing `results.json`), so `npm run measure -- --compare` shows each refactor
   moved nothing.
2. **Refactor cards**, in dependency order: each moves code toward its home with no change to what anyone sees (root
   `CLAUDE.md` rule 6).
3. **The behaviour cards those refactors unlock**: the fixes that were hard while a job had two homes.

**The round's chat**: the owner decides from it, so it reads in a minute. The jobs, their homes and marks come with the "show the
shape first" choice, and go on the page afterwards (step 5); the chat says:

> **Bookings keep breaking: 9 fixes in four weeks.**
> Now: the booking page says the room is free on Friday, and the confirmation then says it is taken. A fix to one misses
> the other.
> Why: "is the room free?" is decided in two places, and the shared price step asks "is this a group booking?".
> After: one place decides it, and both pages ask it (`src/core/rooms.ts`).
> Cards: 1. a check that records today's answers; 2. move the rule to its one place, same answers; 3. group bookings
> priced there too. Nothing anyone sees changes until card 3.
> Needed from you: make these three cards (my pick), show the shape first, change something, or stop?

Then ask (AskUserQuestion): make the cards, show the shape first, change something, or stop. The shape first: the
jobs, their homes and marks as a table in the chat, then ask again without that choice. Only
on yes: each card with `npm run board -- --add "<title>" --label <type> --body-file <file>` (the owner just said yes, so never
`--unsorted`; refactors in the code health area when the board has it), and the dependencies with
`npm run board -- --depends <n> <m>`, so the order lives on the board, never only in a chat or a memory.

## 5. Write the page

`docs/anatomy/<flow>.md` (the shape: `docs/anatomy/README.md`; with none yet, `npm run anatomy -- --flow <name> --page` writes its skeleton): the jobs in order, each one's home today and in the end state,
the marks, the end state and the cards in their order on its "Cards:" line (a goal on this kind takes them in first, so the
reshaping is offered before fixes on the old shape), with today's date on "Looked at". Add its row to `docs/ARCHITECTURE.md`, *Flows and
their jobs*. The page is the owner's doc; commit it with `node workflow/scripts/session.mjs --commit-notes "Anatomy: <flow>"`
when the owner says so. From then on `/spec`, `/review` and the
next round of `/anatomy <flow>` work from it.

A worked example, the first round done by hand on a real project: `.claude/skills/anatomy/example.md`. Read it on a project's
first round.

**This project's own**: when `.claude/project/anatomy.md` exists, read it before you start: it holds this project's own steps and rules for /anatomy, each saying where it goes ("after step 3", "instead of step 5", "always"). Follow it there. It never replaces the owner's yes or "done", the gate, or a sign-off; where it seems to, ask the owner. The kit's updates never write that file (`.claude/project/README.md`).
