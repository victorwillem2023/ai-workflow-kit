# The first real screen

Use the screen's real tasks, words and data. A placeholder screen, technical scaffolding or minor tweak can
wait. If the content is still undecided, settle that first. Use the brief and references from setup. Respect
existing project rules and any explicit choice already made for this card, including a resumed session.

When `--plan` says **choose once**, pause before code or mockups. Ask one question with the recommendation
first. Accept a one-word answer.

- **look** runs `/ui look` (`look.md`) to choose a language across screens. Recommend for customers and teams,
  even in prototype. Wait for the approved Look to land, then resume this card at step 0.
- **mockups** shows three alternatives for this screen. Go to stage 1. The pick supplies the first Look.
- **draft** tries one direction in the live app. Recommend for a private tool once the content settles.
  Use the short path. If the card itself needs a board, explain that up front and use the draft direction
  as variant A alongside B and C before building. Keep the project's board requirement.

A recorded Look skips the question. Follow the Card line unless the owner requested extra mockups or a Look round.
For an existing styled app with an empty guide, base the draft on its actual screens and keep its identity.

## On approval, before shipping

For the first approved medium or large live draft, in its session folder, fill the missing Look in
`docs/STYLE.md` before the shipping gate. Create the section if absent. Describe the approved screen's
visual idea, density, colour meaning, type and distinctive detail in a few sentences. Replace placeholder
values with the actual light/dark tokens, type and spacing from `ui.tokens` (default `src/web/styles.css`).
Record the components used and a dated taste line with the card number and what the owner liked. Use real
picture paths only. Keep existing decisions and notes. Never infer approval from a preview or a small tweak.

Check `node workflow/scripts/look.mjs --plan medium` now says `Look: recorded` and compare the tables with
the actual CSS. Include the guide with the screen in the same commit. A later card updates only what changed.
