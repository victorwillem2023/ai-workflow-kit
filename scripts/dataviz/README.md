# Charts and figures: the guide the kit draws by

Kept in the kit for the people and agents who work on the kit's pages (the change page's figures in
`payload/workflow/tools/lib/changepage.mjs`, the board, the plan's picture). It is never installed in a project.
It is Claude Code's built-in `dataviz` skill (the rules below and `references/`), copied as it was; its
`scripts/validate_palette.js` checks colours by computing them. `npm run test:pages` runs it on the change page's
colours, light and dark.

How the kit uses it: a figure says one thing (a value moved, a wait, a range, batches, where it does nothing), so most
are one series: one colour, its words in the text colour, never in the series colour. Changed, new and gone are the
page's three status colours; each comes with a word or a shape (a dot's legend, "new", a cross), never colour alone.
No hover layer: the page is read once and closed.

## The procedure - do these in order

Color comes LAST. Most bad charts pick colors first.

1. **Pick the form.** What is the data's job - magnitude, identity, polarity, a single headline, change-over-time? The
   job picks the chart type, and sometimes the answer is *not a chart* (a stat tile or hero number).
   -> `references/choosing-a-form.md`
2. **Assign color by the job it does.** Categorical (identity), sequential (magnitude), diverging (polarity), or status
   (state) - each has one rule. Assign categorical hues in fixed order, never cycled. -> `references/color-formula.md`
3. **VALIDATE the palette - run the script, don't reason about Delta E.**
   `node scripts/dataviz/scripts/validate_palette.js "<hex,hex,...>" --mode light`. It returns pass/fail on the
   lightness band, chroma floor, adjacent-pair CVD separation, the normal-vision floor, and contrast. Fix anything that
   FAILs before continuing. Re-run for `--mode dark` with that mode's surface.
4. **Apply mark specs & spacers.** Thin marks, 4px rounded data-ends anchored to the baseline, 2px lines, >=8px
   markers, a 2px surface gap between fills and a 2px surface ring on overlapping marks, selective direct labels.
   -> `references/marks-and-anatomy.md`
5. **Hover layer** (`references/interaction.md`): the kit's pages skip it, see above.
6. **Final accessibility pass.** Identity is never color-alone; dark mode is **selected** - its own steps, validated
   against the dark surface, not an automatic flip.
7. **Render it and look at it.** The validator checks color, not layout - screenshot the output and look for label
   collisions, geometry, and overflow before calling it done.

Then check the result against **`references/anti-patterns.md`** - the catalog of what goes wrong.

## Non-negotiables

- **One axis.** Never a dual-axis chart. Two measures of different scale -> two charts.
- **Color follows the entity, never its rank.**
- **Sequential = one hue, light->dark. Diverging = two hues + a neutral gray midpoint.** Never a rainbow.
- **Run the validator before shipping any palette.** CVD Delta E >= 8 is the target; 6-8 is legal ONLY with secondary
  encoding. A normal-vision floor below 15 is a hard FAIL.
- **Thin marks; selective direct labels (never a number on every point); recessive grid/axes.**
- **Text wears text tokens, never the series color.**
- **Status colors are reserved** and ship with an icon + label, never color alone.
- **Plot the data you have.** Nothing simulated to fill a figure.

## Reference files

| File | What it answers |
|------|-----------------|
| `references/choosing-a-form.md` | Which chart type / is it even a chart? |
| `references/color-formula.md` | The four jobs, the six checks, snap-to-passing |
| `references/marks-and-anatomy.md` | Mark specs, spacers, labels, figures, hero number |
| `references/interaction.md` | Tooltips & hover, filters & time ranges |
| `references/components.md` | The pieces a chart is made of |
| `references/anti-patterns.md` | **What goes wrong - check every chart against this** |
| `references/palette.md` | The reference palette, every parameter filled in |
| `scripts/validate_palette.js` | Runnable checks validator (run it; don't eyeball) |
