# /ui look: find the project's Look with the owner, in rounds

For a project with no Look yet (`docs/STYLE.md` has no *Look* section, or only its placeholders). A project that already
has screens and a style: say that this reads only the subject, not the screens, and go on only on the owner's yes.
No card. Nothing in the app changes until the lock-in (the dev-only `/variants` page below is not the app).

**Rounds**: at most five, each one board and one plain question, then **stop** and wait for the answer. The fifth, when
it comes to that, is always the two best side by side for the owner to pick one.

**Set up**: `node workflow/scripts/session.mjs look` (a second time: `look-2`), work only in that folder. Skip the first Look question inside these rounds. Each round's
board is drawn as at stage 1 step 2 to 4 (`SKILL.md`): the next board number, `docs/design/<Name>.html` from the template,
its pictures (light and dark, each width, looked at before showing) and its README row and notes when it is drawn; all
rounds share one notes file, `docs/design/notes/<n>-look.md`. Each look on a board carries its own token block (the
tokens file's variable names, on a class around that look), so a pick is already tokens. With
`"ui": { "boards": "components" }` the looks are components on the `/variants` page (*Stage 1 with a UI framework*).

1. **Three looks from the subject** (first round). Read `docs/PRODUCT.md` for who uses it and where. Draw the same first
   screen three times with the app's real words and believable data, each from a different part of the subject's world
   (for a trail app: signposts, a paper map, a field notebook), each with a name, its *Where it comes from* sentence,
   how loud it is, and its colour and type in a line. They differ in idea, not in shade (`drawing.md`, the machine look).
   Ask: "Which one is closest, and what do you like in the others?"
2. **Nudges** (next round, at most twice). The pick pushed two or three ways at once along the pairs the answer points
   to: calmer or louder, warmer or cooler, rounder or sharper, more air or denser, or the owner's own words. Ask: "Which
   way, and how far?"
3. **The proof** (next round). The pick on a list, a form, an empty state and an error, on each width, light and dark.
   Ask: "Does it hold up?" A no names what broke: fix that in the next round, which is a proof again.
4. **Lock in**, on the owner's yes to a proof, in the session folder:
   - the tokens file (`ui.tokens`, else `src/web/styles.css`): the pick's token block, light and dark;
   - `docs/STYLE.md`: the *Look* section in full sentences with the last proof's pictures as its reference, the colour,
     type and shape tables from the tokens, the components the proof drew, and one line per round under *Taste lines*;
   - the notes file: the owner's answers in their words, round by round.
   Hand over as any change (`try-it.md`), and `/ship look` on the owner's "done".
