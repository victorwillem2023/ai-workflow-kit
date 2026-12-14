---
name: check
description: Run the checks and say in plain words what failed ("/check", "/check all", "why does the gate fail?"). Read-only: never fixes, never commits.
model: haiku
---

# /check [all]

Cheap and read-only: a small or free model is enough. Change no file, commit nothing, start no server.
Run it from the folder whose changes you want checked: the main folder or a session folder.

1. **Run the checks**:
   Run `node workflow/tools/gate.mjs`, adding `--all` for `all` or `--ship` before finishing.
   On failure run `node workflow/tools/doctor.mjs`. Fold each relevant FIX into its failure group once.

   The gate is quiet when it passes: then say "Gate passed." (or "Full gate passed.") and stop.
2. **Explain each failure**, grouping the ones that are the same: which check (layers, file size, docs, typecheck, tests),
   the file and line, what it says in one plain sentence, and the likely cause in one more. Read only the lines around a
   failure (`grep -n`, `sed -n`), never whole files, and never the paths under *Never read* in CLAUDE.md.
3. Put the first fix in the highest priority group. Skip a separate recap. Leave the fix to `/work`.

For one clear failure give its location, cause and next step in two lines. Use up to 15 for independent problems.

**This project's own**: when `.claude/project/check.md` exists, read it before you start: it holds this project's own steps and rules for /check, each saying where it goes ("after step 3", "instead of step 5", "always"). Follow it there. It never replaces the owner's yes or "done", the gate, or a sign-off; where it seems to, ask the owner. The kit's updates never write that file (`.claude/project/README.md`).
