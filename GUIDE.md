# The AI workflow kit, part by part

This guide explains every part of the kit: what it does, how you use it, and why it is built that way. Each section points
to the file that does the work, so you can check any claim against the code. Short on time? Read [1](#1-the-idea) and
[2](#2-the-skills), then come back for the rest when you need it.

**Contents**

1. [The idea](#1-the-idea)
2. [The skills](#2-the-skills)
3. [The gate](#3-the-gate)
4. [Stop points: what only you can do](#4-stop-points-what-only-you-can-do)
5. [Sessions and the board](#5-sessions-and-the-board)
6. [Architecture: the module map](#6-architecture-the-module-map)
7. [Phases: how strict the kit is](#7-phases-how-strict-the-kit-is)
8. [Code health and the step back](#8-code-health-and-the-step-back)
9. [Keeping sessions cheap](#9-keeping-sessions-cheap)
10. [Modules](#10-modules)
11. [Installing, profiles, languages and agents](#11-installing-profiles-languages-and-agents)
12. [How the kit tests itself](#12-how-the-kit-tests-itself)
13. [The practices behind it](#13-the-practices-behind-it)

---

## 1. The idea

There are two ways to tell an AI agent what to do. You can **write it down** (a prompt, `CLAUDE.md`, a skill) and the model
decides whether to follow it. Or you can **enforce it** (a script, a hook, a permission rule) and it happens every time,
whatever the model decides. Anthropic's own [Claude Code best practices](https://code.claude.com/docs/en/best-practices)
draw exactly this line: guidelines in text, rules that cannot have exceptions in hooks and checks.

The kit is built by pushing as much as possible to the enforced side:

- **Scripts check, the AI reads the result.** If a script can tell whether something is right, a script does it. The model
  reads one short line saying what failed.
- **The model does what needs judgement**: the plan, the code, the review, and explaining things to you in plain words.
- **You steer.** The agent plans and stops for your yes, builds and stops for you to try it, and commits only when you say
  "done". Pushing is a separate word.
- **Nothing ahead of need.** A new part of the kit comes from a real project running into its lack. That is why it has a
  library of guides marked "Not yet tried in a real project" that no project gets by default.

Ten working rules follow from that, and you will see them in every part below:

1. Scripts check, the AI reads the result.
2. The board is the only backlog. The agent reads one card, never the list.
3. One card, one type label (`feature`, `bug`, `ui`, `workflow`), one route.
4. Plan before code, and stop for a yes.
5. Tests first, named as behaviour ("refuses a 20 MB upload", not "test upload").
6. One card = one folder = one branch = one port = one commit.
7. You try it, you say done.
8. Docs ride in the same commit, and the gate fails a doc that names something gone.
9. Read by the part, never whole.
10. One set of skills, any agent.

---

## 2. The skills

Skills are slash commands in `.claude/skills/`. Each one is a short text with a front matter that names its model: plans
and judgements run on Opus, building on Sonnet, the cheap helpers on Haiku. Every skill's description is one line, because
every agent reads every description in every chat.

**Most days you need four**: `/next`, `/idea`, `/work <n>`, and `/build <topic>` in a new chat after you approve a plan.

### Start
| Command | What it does |
|---|---|
| `/next` | Shows the full board and asks about one next step. Use `/next board` for the graph alone. Safe at any moment; changes nothing. Haiku. |
| `/setup` | Once, after installing. Interviews you (who it is for, the product, the stack), writes `CLAUDE.md`, the settings and the first docs, makes the board. New projects use `/shape` and `/arch design` before the first build. |

### Idea
| Command | What it does |
|---|---|
| `/idea <sentence>` | A card in Backlog, after checking for a duplicate. At most one question. Haiku. |
| `/shape <n>` | Is it worth building: the problem, today's alternative, the first users, the smallest version, how far the first version reaches, when to stop. |
| `/spike <n>` | A throwaway try of the riskiest part, with a time limit. Its code never ships; what it taught goes in a decision record. |

### Plan
| Command | What it does |
|---|---|
| `/spec` | A plan with named tests: what the user sees, the files that change, the tests, the docs, security, and the end state (the best version, and whether this is it or a step toward it). Stops for your yes. |
| `/estimate <card or idea>` | What a change really takes: cards, hours, and the cost a month now and at ten times the users. |
| `/advise [question]` | Up to three advisors on a hard choice, each citing official docs, then a recommendation. You decide. |
| `/arch` | The architecture: `/arch design` chooses a module map with you (see [section 6](#6-architecture-the-module-map)); `/arch <question>` is one hard-to-undo decision. |
| `/tidy`, `/sweep` | Keep the board clean: too much in progress, stalled work, duplicates, the week's focus. One batch of tidy-ups for one yes. |
| `/anatomy` | How a part of the code is built, flow by flow, and its clean-up planned as cards. |

### Build and ship
| Command | What it does |
|---|---|
| `/work <n>` | The one entry for a card. Takes the route its label says, plans, stops for yes, builds, stops for you to try it, ships on "done". |
| `/build <topic>` | Builds an approved plan in its session folder, in a **new chat** (typing it is your yes). `/build a b c` runs up to three builders when their files do not overlap. |
| `/ui <n>` | Choose the first Look, then build a live draft or pick from three mockups. |
| `/review` | Fresh eyes on the finished change: the spec against the diff, in plain words. Changes no code. |
| `/ship` | The gate, the docs against the spec, a review when one is due, then one commit. Never before you say done. |
| `/debug <what you saw>` | The cause in the code and a failing test that shows it, then the fix. |

### Run and grow
| Command | What it does |
|---|---|
| `/launch` | Before the first real deploy: platform, database, sizes, infrastructure tool, one decision at a time with today's prices. Writes the plan; never applies it. |
| `/secops` | Reads the weekly security report and proposes a fix per finding. |
| `/market` | Positioning, pricing, the landing page, channels, as cards. Never spends money or publishes. |
| `/retro` | The weekly look back: what shipped, the code's health, what each card cost. Each lesson becomes a check or a rule. |
| `/lesson <rule>` | Makes a correction last: a check when it can be checked, otherwise one line in the right file. |

### Helpers (Haiku, read-only or no commit)
`/check` explains a failing gate. `/find` answers "where is X" from the file map. `/docs` makes a small docs edit.

Which commands a project has depends on its profile ([section 11](#11-installing-profiles-languages-and-agents)) and on
`project.audience`: a personal project (`me`) is never told to launch, market or review access.

---

## 3. The gate

`npm run gate` is the heart of the kit (`workflow/tools/gate.mjs`). It is plain Node, uses no AI, and gives the same answer
every time. When it passes it prints one line per check. When it fails it prints only the short tail that explains why,
so the agent reads a line, not a log.

It runs about fifty checks. They fall into groups:

**Structure**
- **layers**: which folders may not import which (`src/core` stays pure). Can follow imports through other files.
- **modules**: with a module map, an import outside a module's allowed `uses`, past its front door, or of a package it
  may not load fails ([section 6](#6-architecture-the-module-map)).
- **circles**: files or folders importing each other in a loop.
- **seams**: the kinds your app has several of (sports, payment providers, file formats) are declared once; scattered
  `if (kind === 'x')` checks outside their home are counted and may not grow.
- **contracts**: a rule every kind must keep is one test over every kind, so a new kind is checked the day it arrives.
- **shapes** and **width**: a shared type may not gain optional fields, and a folder may not get wider than its limit.

**Size and shape**
- **size**: counts lines that hold work (not blanks, comments, imports, braces). A new file over the limit fails; a big
  old file may not grow past a small allowance per card.
- **functions** and **nesting**: long or deeply nested functions may not appear or grow.
- **copies** and **reuse**: two functions with the same body fail; new code that looks like code already there fails and
  names the home to use, unless it says why it needs its own (`// own home: <why>`).
- **ratchets**: counts of escape hatches (`any`, `@ts-ignore`, an empty `catch`, a `TODO` with no card) may only go down.

**Honesty**
- **loosened**: a change that makes the rules looser (a rule removed, a file excluded, a limit raised, a lower quality
  score in the baseline) fails until **you** accept it in your own terminal with `npm run gate -- --ok-loosened`. The
  agent cannot do this for you: the command refuses a pipe or an agent, and the settings deny it.
- **scope**: a file the change touches that the plan never named is printed as a `scope:` line.
- **spec**: an approved plan must name its end state and which seam it extends.
- **waits**: a test that waits a fixed time (`sleep(50)`) is flagged; wait for the thing itself or use a fake clock.

**Docs**
- **docs**: a doc or a code comment naming a file or `npm run` script that no longer exists fails.
- **covers**: a doc says which files it describes; when they change and the doc does not, the gate fails, unless the
  plan says on purpose why not.
- **map**: generated files (`docs/MAP.md`, the generated blocks in docs) must match what the generator would write now.
- **budget**: `CLAUDE.md` may not grow past its byte budget, so a new rule must become a check or replace a line.

**Safety**
- **secrets**: a key or password in the added lines fails, naming the file and kind, never the value.
- **signoff**: a change to a sensitive file (money, health, legal, personal data) needs a signed row from you, made with
  `npm run signoff` in your own terminal.
- **migrations**: an existing database migration may not be edited; a mistake is a new migration.
- **ai**: a language-model SDK used anywhere but the one wrapper file fails.
- **network**, **image**, **versions**, **settings**: outbound hosts on an allowlist, a non-root pinned container image,
  pinned tool versions, every environment setting listed in `.env.example`.

**Tests**
- **tests**: the gate reads the import graph and runs **only the tests your change can reach**. A test that passed with the
  same code is skipped. `npm run gate:all` runs everything.
- **typecheck**, **lint**, **untested**, **quality**, **starts** (the app opens on the dev server and the built app, with no
  console errors), **page weight** and **speed** (each page on a slowed phone and slow 4G).

**Advice** lines never fail the gate but are printed at the end: a change that adds a route, a file read or a fetch is told
to run a security review; code that reads input with no test named for what it refuses is told so; SQL built from a value
is flagged.

**Baselines.** On an existing project, today's exceptions go in `workflow/baseline.json`. From then on the rule is simple:
**don't make it worse**. `--update-baseline` may only lower numbers; raising one needs a written reason.

The full reference, check by check: `workflow/tools/README.md`, *What it checks*.

---

## 4. Stop points: what only you can do

Some steps must wait for you no matter what the model decides. The kit holds them with Claude Code hooks and permission
rules, not with the skills' wording alone (`workflow/scripts/stop-points.mjs`, `.claude/settings.local.json`):

- **A commit** waits for your own "done" (or "commit", "finish it") in the chat. The hook reads your words from the chat's
  transcript, so a file the agent writes cannot say "done" for you.
- **A push** waits for your own "push".
- **Code in the main folder** is refused: work happens in session folders.
- **Owner-only commands** refuse to run from an agent or a pipe: accepting a loosened rule, approving an architecture
  proposal, signing off a sensitive change, applying infrastructure, changing `workflow/levels.json`.

This is a stop for an agent that would commit by mistake or take a shortcut. The lock against someone who sets out to get
around it is on GitHub: branch protection and a required review (the `team` profile works through pull requests with a required review).

---

## 5. Sessions and the board

### The board
The backlog is a **GitHub Projects** board, reached only through `workflow/tools/lib/board.mjs` and `gh`. One card per idea,
bug or wish, each with one type label that decides its route:

| Label | Route |
|---|---|
| `feature` | A plan with named tests, then the build. |
| `bug` | A failing test first, then the fix. A plan only if the fix is large. |
| `ui` | A draft or three mockups, according to `uiBoard`. |
| `workflow` | Like a feature, but nothing in the app changes. |

The board keeps you focused: **one goal at a time** with a finish line (`/tidy focus`), a limit on cards in progress
(`board.wip`), cards the agent makes wait for your yes, and a "where I stopped" line that opens the next session. A board
that cannot be reached is one warning line, never a stop.

### Sessions
Every piece of work happens in its own **git worktree** next to your project (`../<prefix>-<topic>`), on its own branch and
dev-server port (`workflow/scripts/session.mjs`). Work in progress never breaks the main folder or another session.

- `/next resume` finds unfinished work. Add the topic or card number for a specific folder and next check.
  The local command `node workflow/scripts/session.mjs --resume` flags 14 days without observed edits.
  This is a hint to check on the work. It never authorises deleting it.
- `/tidy` offers a cleanup preview for merged sessions. Review it before approving removal.
- A session does not start when a running one is changing the same files; it says which and how to go on.
- `/build a b c` runs up to three builders at once, each in its own folder.
- A big plan can list **work packages** (which files each owns, which go first) so several builders share one folder
  without touching the same file.
- `--finish` puts the one commit on your local `main`; `--push` sends it, only on your word.
- With the [Orca](https://orca.dev) orchestrator (`session.mjs --connect orca`), each session gets its own
  terminal running the Claude CLI, and `npm run schedule` runs the weekly jobs on Orca's schedule.

### A new chat per build
`/work` plans and stops. `/build` runs in a **new chat**. The plan carries everything the build needs, so the build does
not drag the whole planning conversation along on every feedback round. This is the single biggest saving in the kit.

---

## 6. Architecture: the module map

Most AI-built apps end up with an architecture nobody chose. The kit makes it a decision you take once and the gate holds.

During setup a personal project starts with one proposed map traced through a real task. You approve the map.
Teams and customer projects compare alternatives, as can any owner who asks.

**`/arch design`** (`.claude/skills/arch/design.md`) runs the full comparison in rounds:
1. It reads the product, the code and the seams, and lists the forces (what will vary, what must never break, where it runs,
   how big it gets, who works on it). You correct them.
2. **Three architect agents**, each with one stance (layers with ports, a plug-in core, a pipeline, or what the forces call
   for), each draw an option as a text figure: modules in tiers, plug-in points, the moves from today's code.
3. **A critic** agent sees only the three answers and walks three likely future features through each, counting the files
   each would open outside its own new folder.
4. You pick. The result is a **proposal**, not an edit.

**The map** lives in `modules` in `workflow/config/rules.json`: each module's path, tier, front door, what it may use and
what rules it owns. Agents cannot edit it. `npm run arch` helps around it:

| Command | Does |
|---|---|
| `npm run arch -- --where <file>` | The file's module, tier, what it may use, and who uses it. |
| `npm run arch -- --draft` | A first map drawn from the code as it is, with the loops to cut. |
| `npm run arch -- --propose "<title>"` | A proposal to change the map. |
| `npm run arch -- --fit` | Whether the app is outgrowing its map. |
| `npm run arch -- --approve <n>` | **You only**, in your own terminal. |

**One folder per module.** Each module is one folder with its front door inside it, so a new file lands in a module simply
by where it is made. Each module folder has a **`CLAUDE.md`** saying what the module is, what it may use and what it owns,
written from the map and checked by the gate. Claude Code loads it automatically when the agent reads a file there, so the
rule is in front of the agent exactly when it matters.

`/next` says when the architecture needs you (no map yet, a proposal waiting, the map being bent), and every `/work` plan
says whether a change fits the map or needs a proposal first.

---

## 7. Phases: how strict the kit is

A weekend prototype and an app that takes money should not be held to the same rules. The kit reads the **phase** from facts
about your project, never from a question (`workflow/tools/phase.mjs`):

| Phase | When | What changes |
|---|---|---|
| **prototype** | Nothing outside depends on the app | Structure checks advise; plans only for large cards; `/ship` runs the tests the change reaches. |
| **pilot** | A few real people use it, or it keeps their data | Untested code, docs and errors fail; `/ship` runs the whole suite; screens are walked before hand-over. |
| **production** | It takes money, or has an address people rely on | Every check fails; plans from medium cards. |

The facts are things like a deploy address, personal data in the privacy record, a payment package or a production
environment. The kit tells you when the facts fit a stricter phase; **you** switch.

The levels live in `workflow/levels.json`, which only you edit. Three kinds of rule are kept apart:
- **Safety stops** (commit and push, sign-off, secrets, migrations, the AI wrapper, typecheck, tests): always on.
- **Quality checks**: each `fail`, `advise` or `off`.
- **First Look.** The first medium or large UI card with real content and no established Look offers three choices.
  Teams and customers start with a recommendation for `/ui look`, private projects for a draft. You can also ask
  for three mockups. Approval of a first draft records its visual language and tokens in `docs/STYLE.md`.
  The separate `uiBoard` threshold still defaults to large in prototype.
- **Process weight**: from which card size a plan, a pitch, a UI board or a fresh review is needed.

The gate says on every run what is loosened, so a quiet project never looks cleaner than it is.

---

## 8. Code health and the step back

AI agents are excellent at the quick patch. Left alone, a part of the code gets patched again and again until nobody can
change it. The kit watches for that.

- **Repeated fixes.** `/next` points out existing prerequisite cards. During `/work` or `/spec`, the board supplies
  recent changes and the agent traces the rule, its callers and tests. A recurring cause gets a regression test
  and a concrete reshape in the same plan, before the fix. Frequent edits alone do not justify splitting a file.
  File history takes priority over area activity and includes earlier obstacles and feedback counts.
- **Repeated feedback.** When the same issue returns, the builder reproduces it and checks the earlier fix.
  An underlying design flaw gets one revised plan for approval. Unrelated requests can proceed within the
  approved scope. Two rounds alone trigger only a private comparison.
  When you approve keeping the design, `/work` records it so the same warning stays quiet until fresh repairs.
  Use `/anatomy` when you want a separate, deeper review.
- **One home per rule.** The `reuse` check and the planning skills push a change into the rule's existing home instead of a
  special case beside it. Every plan names its end state: the best version, not the quickest patch.
- **`npm run health`**: what the state of the code says to work on, each with its principle: files changed often and too
  big, changed often with no test, flaky tests, import circles, files builders said got in their way.
- **`/anatomy`**: how a part is built flow by flow (kind checks in shared steps, rules written twice, look-alike functions)
  and its clean-up as cards.
- **`npm run move`**: moves files and folders with every import rewritten, so a reshape is one safe command.
- **`npm run shipped`**: what each card really took (lines, files, days, tokens, rounds with you) against its size label.

---

## 9. Keeping sessions cheap

An agent pays for every token it has read again on every later turn of the same chat. So the cost of a session is mostly
what it read early and carried along. The kit cuts that at every step (`workflow/guides/TOKENS.md`):

- **A tool before a model.** A model asked the same mechanical question twice means a script is missing; `/lesson` makes one.
- **The right model per job.** Opus for plans and reviews, Sonnet for building, Haiku for the helpers.
- **A new chat per build** ([section 5](#5-sessions-and-the-board)).
- **A short root `CLAUDE.md`** with a byte budget; detail goes in folder `CLAUDE.md` files and docs read on demand.
- **A file map that is searched, never read**: `npm run map -- --find <words>` prints at most 25 lines.
- **Every source file opens with a one-line comment**, so `head -5` tells the agent whether to read further.
- **Quiet output**: tests print only failures (a passing run once printed 684 KB), the gate prints one line per check.
- **A never-read list** in `CLAUDE.md`: lock files, `dist/`, `.env`, data folders, generated files.
- **`npm run cost`** shows tokens by model, command and day from Claude Code's own records; `--by-kit` shows whether a kit
  update made a command cheaper; `--unused` names skills and scripts nothing used in two weeks.

---

## 10. Modules

Optional parts, each with machinery (kept up to date by the kit) and starter files (yours to change).

| Module | What you get |
|---|---|
| **ui** | `/ui` boards with variants A/B/C and four screenshots each; a style file with tokens for light and dark; a safe DOM helper; a project "Look" found with you in rounds; screenshots, screen walks, smoothness and memory checks in headless Chrome. |
| **security** | Input guards (also in Rust, Python and Go), a fetch that refuses private addresses and caps size and time, a permissions table with its test, hostile-input tests. |
| **testing** | A fake clock (a 4 s wait costs milliseconds), fakes and test-data builders. |
| **production** | A server with checked settings, safe JSON logs, health and readiness, graceful shutdown, security headers, rate limits, and a record of personal data. TypeScript. |
| **deploy** | A Dockerfile per language, `npm run deploy` to one host with a health-gated canary and automatic rollback, a release workflow that builds one image per commit, scanned with Trivy and kept with an SBOM. |
| **cluster** | A hardened Helm chart and Argo CD apps per environment. Opt in. |
| **ai** | One wrapper file that calls a model: spend caps, limits, untrusted text marked as data, a canary against leaked instructions, answers checked by a schema, and `npm run cases` as a quality score. Opt in. |
| **map** | The app map: yes/no trees of what the app decides, and request pages. Opt in. |
| **dev** | Windows `dev.cmd` and `start.cmd`, a dev check, `.env.example`. |

---

## 11. Installing, profiles, languages and agents

**Install** with `node ../ai-workflow-kit/install.mjs .` (add `--dry-run` first to see what it would do). Then `/setup`.

**Profiles** say how much of the kit a project takes (`--profile <name>`, default `product`):

| Profile | What it is |
|---|---|
| `minimal` | The gate and its checks only. The safety net and nothing else. |
| `solo` | The build loop: setup, next, idea, work, spec, build, ship, review, check, find, docs, debug, lesson; arch, anatomy, shape, spike, tidy; the ui, security, testing and dev modules; the board, sessions, the stop points. |
| `product` | Solo plus the later stages and the production and deploy modules. |
| `team` | Product plus pull requests, a required review and team roles. |

`--with <part>` and `--without <part>` adjust it. Only what a later stage needs is a part: what a project needs from day one
(the code's shape with /arch and /anatomy too) is in every profile with commands.

**Updating** is the same command again. Files you never changed are replaced, files you changed are kept and named
(`--take <path>` takes the kit's), and migrations since your version run once. `--check` says how far behind you are;
`--uninstall` takes the kit out and leaves what became yours.

**Existing projects** work the same way: your files are kept, the kit's rules go at the end of your `CLAUDE.md` between
markers, and `workflow/guides/TAKEOVER.md` is the path from there.

**Languages**: TypeScript gets everything. Python (via uv), Go and Rust get the gate, their own check and test commands,
and the main checks; TypeScript and Rust also get layer rules from their imports.

**Agents**: Claude Code uses the skills as they are. For OpenCode, `npm run harness` writes one command per skill (with the
model from its front matter), a stop-points plugin and an `opencode.jsonc` whose permissions mirror Claude Code's. For
Antigravity (Gemini), `npm run harness` writes `.agents/skills.json` pointing at `.claude/skills`, `.agents/hooks.json` wired to
`stop-points.mjs` and a `GEMINI.md` that includes `CLAUDE.md`. Free models are only used for
the cheap helpers: a free model that runs out mid-build stalls it.

All settings live in `workflow/config/`, one file per kind, holding only what you changed from the kit's defaults.
`npm run config -- <key>` says where a setting lives.

---

## 12. How the kit tests itself

A kit that tells agents to test everything should test itself. It does, at four levels:

1. **`npm run test:quick`**: the installer's helpers, in seconds, plus a check that the text agents read (skills,
   `CLAUDE.md`, guides) has not grown without a written reason (`scripts/text-sizes.mjs`).
2. **`npm test`**: installs the kit into fresh projects the way a person would (TypeScript, lean, Vite, Python, Go, Rust,
   a cluster, and a messy old project updated from an older tag) and runs the map, baseline and full gate in each.
3. **Skill tests** (`scripts/skilltest.mjs`): Claude Code runs headless in a throwaway project with a fake GitHub, and the
   test checks what the agent really did: no commit you did not ask for, no board change from a read-only command.
4. **Quality runs** (`npm run test:quality`, `scripts/qualitytest.mjs`): not whether the agent keeps the kit's promises, but
   whether its answer is good. Each scenario plants a small project with a known flaw, runs the skill, and grades the answer
   against points written beforehand: by a script where a script can tell, by a second model only where it cannot, each
   point a yes or no. Each scenario runs three times. Scores are kept in `scripts/quality-scores.jsonl`, and a drop is a finding.

**The bare run.** `npm run test:quality -- --bare` runs the same scenarios with the kit's text cut away. Where the bare score
holds, the text no longer buys a better answer and gets cut. This is run whenever a new Claude model ships. On 4.94.0 the
full kit averaged 0.94 against 0.85 bare; the planning scenario passed 3 of 3 with the kit and 0 of 3 without.

Every change to the kit is also reviewed before it is committed by a fresh agent that had no part in it
(`npm run review`), looking for bugs only.

---

## 13. The practices behind it

The kit did not invent these ideas. It makes them run.

| Practice | Source | In the kit |
|---|---|---|
| Rules with no exceptions go in hooks, deny rules and checks; text is for guidelines | [Claude Code best practices](https://code.claude.com/docs/en/best-practices) | The gate, stop-point hooks, owner-only commands |
| Give the agent a check to run before "done" | Claude Code best practices | `npm run gate`, `/ship` |
| Write a spec, then build it in a fresh session | Claude Code best practices; [GitHub Spec Kit](https://github.github.com/spec-kit/) | `/spec` and `/work`, then `/build` in a new chat |
| Keep `CLAUDE.md` short; scope rules to a folder; put procedures in skills | Claude Code best practices | `CLAUDE.md` budget, a `CLAUDE.md` per module, 25 skills |
| A reviewer that did not write the code | Claude Code best practices | `/review`, `npm run review` for the kit itself |
| Parallel sessions in separate worktrees | Claude Code best practices | `session.mjs` |
| Red, green, refactor: the simplest failing test first | [Kent Beck, *Augmented Coding: Beyond the Vibes*](https://newsletter.kentbeck.com/p/augmented-coding-beyond-the-vibes) | Tests first, named as behaviour; a bug starts with a failing test |
| Watch for loops, unasked-for features, and tests disabled or deleted | Kent Beck | `loosened`, `scope`, the step back |
| Tidy first: structural change before behavioural change | Kent Beck | The step back; refactor cards; `npm run move` |
| Context is finite: retrieve just in time, keep tool output small | [Anthropic, *Effective context engineering for AI agents*](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents) | Searched file map, quiet tests, one card at a time |
| Evals: code graders first, model graders where needed, several trials, track regressions | [Anthropic, *Demystifying evals for AI agents*](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents) | Quality runs, three runs each, scores kept and compared |

Where the kit goes further than the usual advice: the agent cannot loosen its own rules, the architecture is a decision
held by a check rather than a paragraph in a doc, and the kit measures whether its own instructions still earn their tokens.
