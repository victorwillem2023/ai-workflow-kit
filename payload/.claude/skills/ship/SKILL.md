---
name: ship
description: Finish a session once the owner says it is done: gate:ship, fresh-eyes review when due, docs check, one commit on main (or PR). Never before.
tier: build
---

# /ship <topic>

Run ONLY after the owner has tried this version (handed over via `.claude/skills/build/try-it.md`) and explicitly said done (`"finish it"`, `"commit and push"`). Never treat `"ok"` or `"continue"` as done.

Work in the session folder `../{{PREFIX}}-<topic>` (or the orchestrator folder from `session.mjs --list`).

## 0. Check main

In the main folder, run `node workflow/scripts/session.mjs --check-main`.
- If only uncommitted docs/settings remain in main:
  - `commits.notes: "own"` (default): run `node workflow/scripts/session.mjs --commit-notes "<Area: what changed>"`, then re-run `--check-main`. If its quick gate fails, stop and offer `/check`.
  - `commits.notes: "with-feature"`: run `node workflow/scripts/session.mjs --carry-notes <topic>`.
- If code is left uncommitted in main, stop and tell the owner.

## 1. Check plan & first Look

- Read the linked card's saved plan (`npm run board -- --plan-show <n>`, or a legacy `workflow/specs/<topic>.md` if present).
- For a first approved UI draft, follow `.claude/skills/ui/first-look.md` in the session before the gate.

## 2. Ship gate & fresh-eyes review

1. Run **`npm run gate:ship`** and **`npm run verify -- --plan --ship`** (or reuse current results for the same final diff) in the session folder. Stop and report output if the gate fails or mandatory checks/evidence are missing.
2. **Fresh-eyes review** when the gate's `review:` line says due: spawn ONE fresh read-only reviewer (`npm run models -- review independentReview builder=<model>`, or cross-tool: `node workflow/scripts/session.mjs --spawn <topic> --task review --stage independentReview --builder <model> --prompt-file <file>`) with:
   > In `<session folder>`, review `git diff $(git merge-base main HEAD)` and untracked files (`git ls-files --others --exclude-standard`) against the card's approved plan following `.claude/skills/review/SKILL.md` [plus security review if security triggers apply]. Change no file. Report findings worst first with file and line.
   - Fix findings backed by the plan; show the rest to the owner.
   - If a fix changes user-visible behaviour, hand over again (`try-it.md`) and stop for a new "done".
3. **Sensitive files** (gate's `signoff` line): review is mandatory. Stop and hand the owner the files, sources, and `cd <session folder> && npm run signoff` to run themselves. Never run `signoff` yourself.

## 3. Docs check

Confirm expected docs (`README.md`, guide parts unless deferred by `npm run levels -- --needs upkeep <effort>`, `docs/ARCHITECTURE.md`, `docs/code/<folder>.md`) are updated in the session diff. Never rebuild `docs/MAP.md` by hand — `--finish` regenerates it on top of main.

## 4. Subject & finish

1. Propose `Changelog: <Area: what changed>` (and a short body) for approval. Keep the approved subject and Co-Authored-By line.
2. Check `session.flow` (`direct` vs `pr` — in `pr` mode confirm publication authorization first), then run:
   `node workflow/scripts/session.mjs --finish <topic> --subject "<approved subject>" --body "<body>"`
   - Ship a stacked base before its child; pass `--partial "<what is left>"` if the card stays open.
   - **Direct**: commits once on local main; report unpushed count. Run `node workflow/scripts/session.mjs --push` ONLY when the owner says push.
   - **PR**: report link and checks; run `node workflow/scripts/session.mjs --merge <topic>` only on the owner's word once checks and required approvals are green.
   - **Package** (`npm run surfaces` includes `package`): after landing on main, offer `node workflow/tools/release.mjs patch|minor|major`.

**This project's own**: when `.claude/project/ship.md` exists, read it before you start; it never overrides the owner's yes, "done", the gate, or a sign-off.
