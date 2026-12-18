---
name: models
description: Set up or change model roles, profiles, hosts, local coding budgets, retry and decomposition by answering questions; edits workflow/config/models.json for you and can be run again any time.
tier: build
disable-model-invocation: true
---

# /models

Sets up or changes the project's model configuration by asking the owner questions, without requiring them to edit JSON. Run it again later to see the current setup in plain words and change one part; keep every setting the owner did not ask to change.

## 1. Look first

Read `workflow/config/models.json`, the harness settings in `workflow/config/project.json` and `workflow/guides/MODELS.md` (profiles, host registration, complete local example and the context-size table). Run `npm run models -- profiles --json` and `npm run models -- review --json`; if the file is missing or invalid, say what `npm run models` reports before asking anything. Check which host CLIs answer `--version` (for example `opencode`, `pi`, `codex`) without contacting a provider. Never read, print or write credentials, API keys or private provider files' secrets.

Show the current setup in plain words: active profile, which model and host runs routine work, builds/repairs and review, local caps, whether retry and decomposition are on. If the file has no profiles or settings yet, say that the legacy setup is active.

## 2. Ask what to change

Use AskUserQuestion with the current value as the recommended option where sensible; group related decisions, two rounds at most. Ask only what the file and code do not already answer:

- **Goal:** keep the current setup, local-first, subscription/cloud-first, or two or three switchable profiles (for example premium, hybrid, budget — names and count are the owner's). Say how each is chosen later: `--profile <name>` on `build:loop` or `npm run models`, or `defaultProfile`.
- **Models and hosts:** which host runs automatic local builds (`opencode` or `pi`), each role's host binding (`opencode` or `pi` as `provider/model`; Codex roles use `"agent": "codex"`, optionally `"codex": true` to pin generated Codex agents, with `model` set to a Codex model id and an explicit `effort`; Claude or Antigravity review roles use `"agent": "claude"` or `"agent": "antigravity"` with a model id those CLIs accept), canonical `model` id, whether it is local, context limit and timeout. Use ids the owner names or that the host lists (for example `opencode models`); never invent a provider/model binding or a host variant. Remote roles use `effort: "providerDefault"`; local roles need an explicit effort at or below `localCoding.maxEffort`.
- **Task routing:** which role handles routine work (`work`, `next`, `check`, `idea`, `docs`, `lesson`), builds and repairs (`build`, `debug`, `complexBuild`, `repair`), and review (`review`, `independentReview`). Review must use a different canonical `model` from the writer; independent review stops closed otherwise. Set `escalation` only if a read-only diagnosis role should be tried.
- **Local budgets and retry:** propose starting values from the context-size table in `MODELS.md` (input estimate plus output cap must fit `contextTokens`, and host variants must cover the caps): for example `maxRetries` 2 (0-3), `maxMinutes` 8 (1-30), `targeted.maxCompilerCorrections` 1, `localCoding.maxOutputTokens` 8192, `difficultRetry.maxOutputTokens` 16384 with `maxUses` 1. When enabling retry, write all required keys `maxRetries` and `maxMinutes`; when writing `localCoding`, include required `maxEffort` and `maxOutputTokens`; `difficultRetry` requires `maxOutputTokens` larger than `maxOutputTokens`, `maxUses` and `on`; `targeted.maxCompilerCorrections` defaults to 0 if omitted, so set it explicitly. Ask whether decomposition should be enabled: when the object exists defaults are `enabled` false, `filesPerTask` 1, `maxTasks` 16 (at most 64), `maxPromptChars` 12000. Tasks are bounded by `maxTasks` and share the `maxMinutes` deadline; they do not consume repair slots, so allow enough time for one task per file group. Mention `maxContinuations` currently has no effect; leave it 0.
- **Provider registration:** if a chosen model is not registered in the host's private config (OpenCode: `~/.config/opencode/opencode.json`; Pi: its own provider settings; Codex: its CLI login/access; Claude/Antigravity: their CLI access), explain what to add there and where; never put endpoints, keys or tokens in the repository. Subscription access must be verified as included or billed separately; keep `available: false` until the owner confirms, then set it true. For OpenCode local roles, define effort/output variants in the private config and map them in `variants` (for example `"high": { "base": "high-8k", "raised": "high-16k" }`); a missing variant stops dispatch.

## 3. Write and check

Write `workflow/config/models.json` as valid JSON using only schema keys (`models`, `assignments`, `overrides`, optional `defaultProfile`, `profiles`, `retry`, `localCoding`; roles: `model`, `effort`, `agent`, `opencode`, `pi`, `codex`, `available`, `fallbacks`, `local`, `timeoutSeconds`, `contextTokens`, `variants`). With profiles, `defaultProfile` must name one and every profile must validate; top-level `assignments`/`overrides` may serve as the shared base. Keep roles not mentioned by the owner.

Then run:

- `npm run models -- profiles` to preview every route, and `npm run doctor` to check model routes and disabled profiles.
- `npm run harness` after any change to roles, assignments, overrides, `defaultProfile`, effort, host bindings (`opencode`, `pi`, `codex`, `variants`) or `harness.opencode.useChatModel`, because generated agent files and command pins read this config; confirm with `npm run harness -- --check`.
- If validation reports a field path, fix it before finishing. Do not contact a provider, spend money or start a build.

## 4. Tell the owner

In plain words: active profile, which model and host runs each kind of task, local or remote and the caps, whether retry and decomposition are on, and that a fresh chat is needed after `npm run harness`. If a provider or subscription is still unregistered or unverified, name exactly what remains and keep that role `available: false`. Mention they can run `/models` again any time to change these settings.
