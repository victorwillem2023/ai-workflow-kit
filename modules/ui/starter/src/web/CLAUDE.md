# src/web: notes for AI coding agents

Loaded when you work on the UI (`src/web`, the style sheet, `index.html`). The overall flow and rules are in the root CLAUDE.md;
`docs/MAP.md` lists every file.

**New feature here**: <where a new action, a new style and a new panel go: one line, folder names>. Rules: root CLAUDE.md,
*Code structure* and *Changing existing code*.

## Rules here
<Only the rules for this folder, as bullets: which narrow context each area file gets, where start-up code goes, how the
style sheet is split. Keep this file short: it is loaded with every file read in `src/web`.>

**Where things are**: `docs/code/web.md` holds the notes on where each part of the UI lives and how it connects.
`grep -n` it for the feature or name you touch; read it whole only for work across the area.

## UI style (the bible: `docs/STYLE.md`)
Every screen, panel and popup follows `docs/STYLE.md`. It is binding, not advice. The mockups are in `docs/design/png/` (index in
`docs/design/README.md`: grep it for the board number, don't read it whole); what still has to move to the style is on the board (label `ui`, one card per screen or part): read that
card first and leave a comment on it when you stop.

**Before writing or changing any UI code:**
1. Read the core of `docs/STYLE.md` (tokens, components, rules; it ends with the *Board notes* index), then any board for that
   screen: its picture in `docs/design/png/` and its notes file in `docs/design/notes/`. Not the other notes files. Build what the board shows.
2. Record first-draft tokens and components on approval. Otherwise use the ones in `docs/STYLE.md`. No new hex colours, font sizes, radii, shadows or inline `style` attributes.
3. Behaviour rules: one primary button per view; meaning never rests on colour alone; taps are 44 px; works at each width of
   `npm run surfaces -- --widths` (phone width only when the web app is used on phones: `project.surfaces`), in light and dark,
   with the keyboard.
4. <Project rules that came out of boards: shared empty/loading/error states, the one bottom sheet on phones, and so on.>
5. **New screen or part**: follow `/ui` step 0 for the Look and the card's board or draft. For a non-ui card ask to relabel or split first.
- **A script that needs a real browser** (walk a flow, inspect visual-only changes, measure the page): `workflow/scripts/browser.mjs` (`openBrowser`) or `shots.mjs` (for visual-only work, note viewport, action, and expected result; if unavailable, note what remains for the owner);
  `workflow/scripts/memory.mjs`, `smooth.mjs` (`workflow/guides/SCREENS.md`, *Feel*), and `weigh.mjs` measure leaks, jank, and bundle weight.
6. **Browser feedback** is one numbered list per round: one pass per round, with before and after pictures (`workflow/scripts/shots.mjs`).
7. If you must deviate from a board, say so in the commit body and in your reply, and write it in the board's notes file (`docs/STYLE.md`
   too when a token, component or rule changes). Never leave code and style sheet disagreeing.

Rules 1 to 4, 7 and the checklist below hold for every edit in `src/web`, whatever the card's label; only the board, the
pictures and the numbered feedback rounds are kept to `ui` cards.

**Done checklist for any UI change** (check all, report exceptions, include `/ui` board items): tokens only, no inline
styles, matches the board (or the difference said), one primary button per view, meaning not by colour alone, 44 px targets,
keyboard works, light and dark, each width the surfaces have (`npm run surfaces -- --widths`), the board card closed if one shipped.
