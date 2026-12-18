# Choosing models

For workflow commands use `npm run models -- <skill>` when `workflow/config/models.json` exists. Append `complexBuild` for complex builds, `designBoard` or `browserIteration` for /ui, and `independentReview builder=<actual model or role>` for independent reviews. Prefer these over skill model hints. If unavailable, name the handoff. Never claim a switch or independent review that did not happen.

Edit `workflow/config/models.json`. The installer keeps this project file across updates. Run `npm run models` to validate and list preferences, including optional modules. Use `npm run models -- build` for one skill, `npm run models -- profiles` to preview all profiles, and add `--profile <name>` or `--json` for one run or machine-readable output. No preview sends code to a provider or buys access.

## Profiles and routing

Profiles are data; names such as `premium`, `hybrid`, `budget` below are examples, not built-in defaults. A project without `profiles` keeps the legacy single-role behaviour. When `profiles` exists, `defaultProfile` is used unless a command passes `--profile`. Only `assignments`, `overrides`, `retry` and `localCoding` may differ per profile; common `models` stay at the top level. Profile objects merge recursively over the base (arrays and scalars replace, explicit `false` and `0` stay).

Example overlay (replace IDs, bindings and availability with values verified on your host):

```json
{
  "models": {
    "subscription": { "model": "replace-with-verified-subscription-model", "effort": "providerDefault", "available": false, "local": false, "timeoutSeconds": 420 },
    "flash": { "model": "deepseek-flash", "opencode": "deepseek/deepseek-flash", "effort": "providerDefault", "local": false, "timeoutSeconds": 420 },
    "coder": { "model": "qwen4", "opencode": "localqwen/qwen4", "effort": "high", "local": true, "timeoutSeconds": 180, "contextTokens": 32768, "variants": { "high": { "base": "high-8k", "raised": "high-16k" } } }
  },
  "assignments": {},
  "overrides": {},
  "defaultProfile": "budget",
  "profiles": {
    "premium": { "assignments": { "work": "subscription", "spec": "subscription", "arch": "subscription", "build": "subscription", "debug": "subscription", "review": "flash" }, "overrides": { "complexBuild": "subscription", "repair": "subscription", "escalation": "subscription", "independentReview": "flash" } },
    "hybrid": { "assignments": { "work": "subscription", "spec": "subscription", "arch": "subscription", "build": "coder", "debug": "coder", "review": "subscription" }, "overrides": { "complexBuild": "coder", "repair": "coder", "escalation": "subscription", "independentReview": "subscription" } },
    "budget": { "assignments": { "work": "flash", "spec": "flash", "arch": "flash", "build": "coder", "debug": "coder", "review": "flash" }, "overrides": { "complexBuild": "coder", "repair": "coder", "escalation": "flash", "independentReview": "flash" } }
  },
  "retry": {
    "enabled": true, "maxRetries": 2, "maxMinutes": 8,
    "stopOnRepeatedFailure": true, "stopOnRegression": true, "maxContinuations": 0,
    "targeted": { "enabled": true, "allowGeneratedTestRepair": true, "maxFiles": 1, "maxFeedbackChars": 4000, "maxCompilerCorrections": 1 }
  },
  "localCoding": {
    "maxEffort": "high", "maxOutputTokens": 8192,
    "difficultRetry": { "maxOutputTokens": 16384, "maxUses": 1, "on": ["outputTruncated", "reasoningLimitWithFailure", "progressWithFailures"] }
  }
}
```

Role settings: `model` (canonical stable identity used for independence), `effort` (`minimal`..`max` or `providerDefault`), optional `agent`, `opencode` (`provider/model`), `codex`, `available`, `fallbacks`, `local`, positive `timeoutSeconds`, `contextTokens`, and `variants` (requested effort -> host-native variant ID, or `{ "base": "...", "raised": "..." }` so the normal and difficult-retry output budgets each have an explicit host variant; a plain string covers only the base request). Stage overrides are `complexBuild`, `repair`, `escalation`, `designBoard`, `browserIteration` and `independentReview`; missing `repair` inherits `build`, missing `escalation` means handoff. A disabled role (`available: false`) never blocks another profile; an unknown profile, missing role or bad field path stops that route.

## Local coding and retries

`localCoding.maxEffort` caps requested and effective local effort (including variants); `providerDefault` is refused for local roles when a ceiling is set, and failures or the complex-build heuristic never raise effort. Local coding uses `maxOutputTokens` on ordinary requests; a qualifying `localCoding.difficultRetry` repair may use the larger cap once per configured trigger while slots remain. `maxContinuations` is validated but has no effect yet (truncation stops or uses one `difficultRetry`). Remote/subscription roles keep their own effort and limits.

`npm run build:loop -- <card> [--profile <name>] [--dry-run] [--json] [--resume]` runs one approved implementation turn in a session worktree, owns validation and repair (never a nested `/build`) and stops for owner verification before commit, push or ship:

1. Requires the approved session plan, a clean baseline and a green baseline; path-triggered checks such as lint run even on an empty diff (a red baseline stops before any model call).
2. Validates in order: patch scope/syntax, typecheck (dependent tests are skipped on failure), tests and due checks, then the full gate.
3. Targeted repair keeps the smallest implicated scope: only the affected production file or one named generated test (with production hashes frozen), rejects outside-scope files, weakened assertions, skips and edits outside the test span, and reverts a rejected compiler patch before one narrower compiler correction within its sublimit. It never weakens acceptance criteria.
4. A passing candidate goes to a fresh independent reviewer that excludes every writer model (including test-only and fallback writers). Review blockers consume a remaining repair slot. Without an eligible reviewer the loop stops closed.
5. Stops on success, deadline, retry budget, repeated failures, regressions, truncation without a permitted raised retry, timeout/quota/unavailable provider, malformed response or ambiguous evidence. Local-to-cloud fallback is refused. State, counters, writer history and sanitized events live in private Git storage; `--resume` continues with the remaining budget, and a profile switch (`--resume --profile <name>`) cannot add slots or time and requires `--confirm-remote` when it introduces a new remote disclosure.

With retry missing or disabled, `/build` keeps its normal path. When enabled, `/build` invokes `npm run build:loop -- <card>` once, or prints that command as the handoff if the host cannot run it. `--dry-run` reports routing, scope, budgets and missing capabilities without launching a provider or touching tracked files. A red baseline may be measured only in a disposable benchmark with `--allow-red-baseline`; it is reported as baseline-blocked and never passes the production gate.

## Build size and availability

`npm run models -- build` recommends `complexBuild` at review size (tracked diff), for sensitive paths (including untracked files), or after two failed fixes (`attempts=2`). Before coding pass `effort=large`; labels needing a spec also qualify. Explicit `complexBuild` wins. Add `"fallbacks": ["secondary"]` for ordered alternatives; local writers never silently fall back to remote roles. Set `"available": false` on unusable roles. For one command append `available=id1,id2` or `--opencode` to limit choices to `opencode models` output; a listing cannot verify quota or a successful request. With no eligible role the command stops. Pass the actual writer identity to review.

## Native settings and host registration

Claude, Gemini and active Codex chats use the recommendation as a handoff. Keep provider registrations, endpoints and credentials in the host's private registry (environment/file references, never in the repository). Verify included subscription access versus separate API billing before enabling a model; a login alone does not prove access. In the example above the subscription role stays `available: false` until verified, and the placeholder is never dispatched.

`localCoding.decomposition` with `{"enabled":true,"filesPerTask":1,"maxTasks":16,"maxPromptChars":12000}` runs local builds in fresh file groups. Preview via `npm run build:loop -- 8 --dry-run`.

Set `agent` per role. For Pi use `"agent": "pi", "pi": "provider/model"`. Pi starts fresh, receives the prompt on stdin and applies `effort` through `--thinking`. The budget extension sets `max_tokens`, `max_completion_tokens` or `max_output_tokens` per request. Verify provider support. Read-only Pi disables tools. Decomposed Pi disables shell access.

For OpenCode use `"agent": "opencode", "opencode": "provider/model"`. Define effort and output limits as private `opencode.jsonc` variants and map them in `variants`. Missing required mappings stop dispatch. The adapter uses a private prompt file. Both hosts record sanitized events and enforce timeouts. Set `agent` explicitly with dual bindings and keep the same `model` identity across hosts to prevent self-review.

By default interactive OpenCode commands inherit the chat model; set `harness.opencode.useChatModel: false` in `workflow/config/project.json` and run `npm run harness` to pin command models from `models.json`. The build loop always passes the resolved model explicitly. Add `"opencode"` to a role only with an actually available provider; `"codex": true` pins matching Codex agents. Review `npm run harness -- --check`; existing projects with custom `CLAUDE.md` can copy the first paragraph into it.
