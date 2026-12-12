# AI workflow kit

**Scripts check. The AI reads the result. You decide.**

A kit for building real apps with Claude Code (or OpenCode, or Antigravity / Gemini) that keeps the agent honest, cheap and on track: plans you
approve, tests first, a gate of about 50 deterministic checks, one commit only when you say "done", and an architecture the
agent cannot quietly bend.

> Latest release: **`v4.104.1`**. What changed and why, version by version: [`CHANGELOG.md`](CHANGELOG.md).
> The full tour of every part: **[`GUIDE.md`](GUIDE.md)**.

---

## Your first card

Start with `/setup`, then use `/next` to pick a card. If the board is empty, describe one with `/idea`.
Use `/work <number>` to agree on a plan. Open a fresh chat for `/build <topic>` after approval.
Run `npm run doctor` in the installed app to check local prerequisites, settings and generated commands.

## Why this exists

AI coding agents are good at writing code and bad at a few things that matter a lot once an app is real:

- They say **"done"** when it is not done.
- They **drift**: a second copy of a rule here, a special case there, a test quietly loosened to get green.
- They **forget** what you told them last week, and re-read half the repo every chat to find out again.
- They **cost** more than they should, because every token read early is paid again on every later turn.

Most kits answer with more prompt text: longer rules, more IMPORTANT. This one answers with a different rule:

**Whatever a script can check, a script checks.** Layers, file sizes, copied code, secrets, stale docs, a rule loosened,
the module map, what to build next, the weekly security report: all scripts that give the same answer every time and cost
nothing to rerun. The model is kept for what needs judgement: the plan, the code, the review, and the words it says to you.

That makes it:

- **Honest**: a check cannot be talked out of. A script does not say "done" when it is not.
- **Cheap**: the agent reads one failing line, not a log. A passing gate prints one line per check.
- **Safe**: commits and pushes wait for *your* word, held by hooks, not by the agent's good intentions.

## What a day looks like

```text
/idea a button to export a PDF        → a card on your GitHub board (duplicates checked first)
/work 42                              → the agent reads that one card and writes a short plan; it stops for your yes
/build export-pdf     (in a new chat) → tests first, built in its own folder, branch and port; then it stops
   you try it at the URL it gives you, and send feedback as a numbered list
"finish it"                           → the gate, a fresh-eyes review if the change is big, one commit on local main
session.mjs --push                    → only when you say so
```

Not sure what to type? **`/next`** reads the board, the security alerts and where the project stands, and tells you.

## Quick start

Needs Node 26+, git, the [GitHub CLI](https://cli.github.com/) and [Claude Code](https://claude.com/claude-code) (or OpenCode, or Antigravity).

```sh
git clone https://github.com/victorwillem2023/ai-workflow-kit
gh auth login && gh auth refresh -s project      # the board lives in GitHub Projects

cd my-app                                         # a git repo: new or existing
node ../ai-workflow-kit/install.mjs . --dry-run   # see what it would add, change and keep
node ../ai-workflow-kit/install.mjs .             # install (it prints the one npm line for the packages it needs)
```

Then open Claude Code in the project and type **`/setup`**. It interviews you (who the app is for, the product, the stack),
writes your `CLAUDE.md`, settings and first docs, makes the board, runs the gate, and stops for your yes before one commit.
After that: **`/next`**.

### Updates and recovery

From the app's Git root, preview with `node ../ai-workflow-kit/install.mjs . --update --dry-run`.
Run `node ../ai-workflow-kit/install.mjs . --update --backup` to save a restore point, even when a
generation step fails. Pause other edits during the run. The installer compares regular project files
before and after in memory. It saves changed files and the old kit path in the worktree's Git directory.
The next backed-up change replaces that restore point. Ignored kit paths are included, but arbitrary
ignored files, symlinks, empty directories, dependencies and external services are outside the backup.

Preview recovery with `node ../ai-workflow-kit/install.mjs . --rollback --dry-run`. Remove `--dry-run`
to restore. If a saved path changed afterward, rollback stops before writing. Unrelated later edits stay.

### As the project grows

Use [model routing](payload/workflow/guides/MODELS.md) to choose models and fallbacks.
Run `npm run cost -- --efficiency --days 30` for context by command, repeated reads in Claude chats
and tokens per measured shipment. Compare releases with `npm run cost -- --by-kit`.

Want only the safety net? `--profile minimal` installs the gate and its checks, with no commands, board or sessions.

## What's in the box

| Part | What it does for you | Guide |
|---|---|---|
| **The gate** | ~50 checks in one command, quiet when it passes: layers, the module map, size, copies, reuse, secrets, stale docs, loosened rules, and only the tests your change can reach. | [The gate](GUIDE.md#3-the-gate) |
| **Skills** | 25 slash commands from idea to market: `/next` `/idea` `/shape` `/spec` `/work` `/build` `/review` `/ship` `/debug` `/arch` `/launch` `/retro` and more, each on the right model (Opus plans, Sonnet builds, Haiku helps). | [Skills](GUIDE.md#2-the-skills) |
| **Stop points** | Claude Code hooks: no commit without your "done", no push without your "push", no code written in the main folder. | [Stop points](GUIDE.md#4-stop-points-what-only-you-can-do) |
| **The architecture map** | `/arch design`: three architect agents draw options, a critic walks future features through them, you pick. Then each module is one folder with a `CLAUDE.md` saying what it may use, and the gate holds it. | [Architecture](GUIDE.md#6-architecture-the-module-map) |
| **Sessions** | One card = one git worktree = one branch = one port = one commit. Up to three builders side by side, never on the same files. | [Sessions](GUIDE.md#5-sessions-and-the-board) |
| **The board** | GitHub Projects as the only backlog. One goal at a time, a work-in-progress limit, a "where I stopped" line between sessions. | [The board](GUIDE.md#5-sessions-and-the-board) |
| **Phases** | Prototype, pilot, production, read from facts about who depends on your app. Fast while you build, strict once people rely on it. | [Phases](GUIDE.md#7-phases-how-strict-the-kit-is) |
| **Code health** | The step back: a part that keeps breaking is reshaped before its next fix. `/anatomy`, `npm run health`, seams and contracts. | [Code health](GUIDE.md#8-code-health-and-the-step-back) |
| **Cost control** | A new chat per build, a file map that is searched not read, a test reporter that prints only failures, `npm run cost` per command. | [Tokens](GUIDE.md#9-keeping-sessions-cheap) |
| **Modules** | UI boards with variants A/B/C, security guards, a production server, one-command deploy with rollback, a Helm chart, an AI wrapper with spend caps. | [Modules](GUIDE.md#10-modules) |
| **Quality runs** | The kit tests its own text: planted bugs graded with and without the kit, so a rule that no longer helps a new model gets cut. | [Quality runs](GUIDE.md#12-how-the-kit-tests-itself) |

## Built on what the best AI-coding advice says

You have probably read these ideas. The kit turns each into something that runs.

| The practice | Where it comes from | How the kit holds it |
|---|---|---|
| Rules that must always hold belong in hooks and checks, not in prompt text | [Claude Code best practices](https://code.claude.com/docs/en/best-practices) | The gate, the stop-point hooks, deny rules on the settings only you may change |
| Give the agent a check to run before it says "done" | Claude Code best practices | `npm run gate`; `/ship` refuses to commit on a red gate |
| Plan first, then build from the written spec in a fresh session | Claude Code best practices, [GitHub Spec Kit](https://github.github.com/spec-kit/) | `/spec` and `/work` stop at the plan; `/build` runs in a new chat |
| Test-driven development; watch for the agent deleting or loosening tests | [Kent Beck, *Augmented Coding*](https://newsletter.kentbeck.com/p/augmented-coding-beyond-the-vibes) | Tests first, named as behaviour; the `loosened` check fails any rule or test loosened without your OK |
| Tidy first: structure before behaviour | Kent Beck | The step back: a part that keeps breaking is reshaped before its next fix |
| Keep `CLAUDE.md` short; scope rules to one folder | Claude Code best practices | A byte budget on `CLAUDE.md`; a `CLAUDE.md` per module folder |
| Context is a scarce resource: load just in time, keep tool output small | [Anthropic, *Effective context engineering*](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents) | A searched file map, quiet tests, a gate that prints only the failing tail |
| A reviewer that did not write the code | Claude Code best practices | `/review` in fresh eyes, due by the size and risk of a change |
| Parallel agents in separate worktrees | Claude Code best practices | `session.mjs`: one worktree and port per card, file claims so two never collide |
| Evals: deterministic graders first, several trials, regressions tracked | [Anthropic, *Demystifying evals*](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents) | `npm run test:quality`: planted projects, graded by script where possible, 3 runs each, scores kept |

## Measured, not claimed

The kit grades its own skills on small planted projects with a known flaw, three runs each, once with the full kit and once
"bare" (`CLAUDE.md` emptied, each skill cut to its front matter). On kit 4.94.0:

| | Full kit | Bare |
|---|---|---|
| Average score over 5 scenarios | **0.94** | 0.85 |
| Runs that passed | **12 of 15** | 8 of 15 |

The biggest gap is in planning: asked to spec a feature, the bare agent never once named the one home a rule should live in
(0 of 3 passes, against 3 of 3 with the kit). And where the bare run scored *higher* (the code review scenario, 1.00 against
0.93), that is the signal to cut text the model no longer needs. Raw scores: [`scripts/quality-scores.jsonl`](scripts/quality-scores.jsonl).

## Fits your setup

- **ChatGPT (Codex)** in a local checkout. Set `"codex": true` inside `harness` in `workflow/config/project.json`, run `npm run harness` and start a fresh session. Review and trust the project hooks in `/hooks` before relying on them. Try `$next`, `$spec <topic>` or `$ai-workflow` for the installed list. See [Codex setup](payload/workflow/guides/CODEX.md).
- **Agents**: Claude Code as is; OpenCode and Antigravity (Gemini) through `npm run harness`, which writes their commands, skills bridge, permissions and stop-point hooks from the same skills.
- **Languages**: TypeScript gets everything. Python (through uv), Go and Rust get the gate, tests and the main checks; the
  kit's own tools are plain Node.
- **Profiles**: `minimal` (the gate only), `solo` (the build loop, with the code's shape), `product` (every stage, the default), `team` (pull
  requests and required reviews). `--with` and `--without` pick single parts.
- **Existing projects**: install into them. Your files are kept, the kit's rules go at the end of your `CLAUDE.md` between
  markers, and today's state becomes the baseline, so you are only held to not getting worse.
- **Updates and leaving**: run the installer again to update (migrations run once, files you changed are kept and named).
  `--uninstall` takes it all out again.

## Honest about what is not there yet

- Built and used first on Windows; everything except two `.cmd` helpers is plain Node and runs anywhere.
- The production server module is TypeScript only for now.
- Feature-flag code, accessibility tests as kit code, and errors from a tracker becoming cards by themselves are **not yet** shipped.
- A new part comes from a real project running into its lack, never ahead of one. Guides written before that rule
  (service mesh, ads, agent-to-agent) live in the kit's library and say "Not yet tried in a real project" at the top.

## Learn more

- **[`GUIDE.md`](GUIDE.md)**: every part of the kit, what it does and why.
- [`CHANGELOG.md`](CHANGELOG.md): every version, what it fixed and why.
- In an installed project: `workflow/guides/WORKFLOW.md` (day to day) and `workflow/tools/README.md` (the reference).

MIT licensed. See [`LICENSE`](LICENSE).
