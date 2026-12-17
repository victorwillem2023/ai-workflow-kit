# Choosing models

For workflow commands use `npm run models -- <skill>` when `workflow/config/models.json` exists. Append `complexBuild` for complex builds, `designBoard` or `browserIteration` for /ui, and `independentReview builder=<actual model or role>` for independent reviews. Prefer these over skill model hints. If unavailable, name the handoff. Never claim a switch or independent review that did not happen.

Edit `workflow/config/models.json`. The installer keeps this project file across updates.
Run `npm run models` to validate and list preferences, including skills from optional modules.
Use `npm run models -- build` for one skill. For example, change assignments.build to deep
to give routine builds high effort. Change models.primary once to try a different default everywhere.
The defaults are recommendations. No command here sends code to another service or buys access.

- `npm run models -- build complexBuild` selects the complex implementation role.
- `npm run models -- ui designBoard` and `npm run models -- ui browserIteration` select different design stages.
- `npm run models -- review builder=deep` picks a different model even when two roles share Astra.
  Omit the builder only for a preview. The tool assumes the ordinary build assignment.
  Independent review requires the actual builder. For example, after a complex build using primary,
  run `npm run models -- review independentReview builder=primary`. A fixed reviewer using the same model fails.
  Always use a fresh reviewer when required. `node workflow/tools/review.mjs --run [builder]` resolves this configuration itself and launches the configured agent (Codex, Claude, Antigravity or OpenCode). An opposite recommendation does not perform the review.

## Build size and availability

`npm run models -- build` recommends the complex role at review size (tracked diff), for sensitive paths
(including untracked files), or after two failed fixes (`attempts=2`). Before coding, pass `effort=large`.
Labels needing a spec also qualify. Explicit `complexBuild` wins.

Add `"fallbacks": ["secondary"]` to a role for an ordered list of alternatives. Set `"available": false`
on roles you cannot use. For one command, append `available=id1,id2` or `--opencode` to limit choices
to the output of `opencode models` using the provider IDs below. A listing cannot verify quota or a
successful request. With no eligible role the command stops. Pass the actual role or model to review.

## Native settings

Claude, Gemini and active Codex chats use the recommendation as a handoff. Select the model in the host.
For automatic settings, confirm access and supported effort levels in your host first.
Run `npm run harness` after changing native settings, then open a fresh session.

- Add `"opencode": "provider/model-id"` to a role to generate an OpenCode command with that model and its effort variant.
  Existing harness settings apply without it and for dynamic `opposite` reviews. Check the reviewer at runtime.
- Set `"codex": true` on a role whose model ID works in Codex to pin matching custom agents.
  Plan uses spec, build uses build and explore uses find. Plan also handles review requests, so check the actual reviewer separately.
  Never point a Codex agent at an unavailable provider.

Review the generated files with `npm run harness -- --check`. Existing projects with custom CLAUDE.md
can copy the first paragraph into it to enable stage prompts for all hosts.
