# ChatGPT with local Codex

Set `"codex": true` under `harness` in `workflow/config/project.json` and run `npm run harness`. Start a new session in the checkout. If AGENTS.md already existed, make sure it directs Codex to read CLAUDE.md. OpenCode also reads AGENTS.md first.

Review the project and its two hooks in `/hooks`. Until trusted, Codex skips the hooks. UserPromptSubmit records the owner's commit and push approvals separately for this session. PreToolUse checks shell commands and every apply_patch target, including renames. These checks cover supported tool events only. Keep Codex sandbox and approval settings in force. See [Codex hooks](https://learn.chatgpt.com/docs/hooks).

Try `$next` or `$ai-workflow` for the installed list. Use `$spec <topic>`, review the plan, then explicitly start `$build <topic>` in a new session. Keep the project's session folder and finish steps. Give commit and push approval in separate plain messages when requested.

Each generated skill reads its original under `.claude/skills`. The main model stays selected. Opus, Sonnet and Haiku suggest high, medium and low reasoning effort. The workflow_plan and workflow_explore agents are read-only. workflow_build inherits the session's permissions. If a skill requires an independent reviewer, stop if none is available.

After skill changes run `npm run harness` and `npm run harness -- --check`. Resolve name conflicts manually. Turning generation off leaves installed files in place. Uninstall removes unchanged generated skills, roles and hook entries and keeps AGENTS.md.
