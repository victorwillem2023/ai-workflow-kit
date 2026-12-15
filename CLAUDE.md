# The AI workflow kit: notes for agents working on the kit itself

This repository is the kit, not a project that uses it: `install.mjs` copies `payload/`, `starter/` and `modules/` into a project.
This file is never installed (a project's `CLAUDE.md` comes from `starter/CLAUDE.md`).

## Every change
- **Scripts first, checks that fit the risk**: run `npm run test:quick` (seconds) and `node scripts/text-sizes.mjs` before judging by hand. Pick the smallest reliable check for each risk; test behaviour rather than grepping prompt wording. Text agents read may not grow without a reason: `node scripts/text-sizes.mjs`
  says which grew and how to record why (`--accept <file> "<why>"`). Shorten first.
- **Kit tests that need a project** (`payload/workflow/tests`): install into a throwaway folder in the scratchpad and run them
  there. A change to a `.ts` or `.d.mts` file: `npm run typecheck` (`scripts/typecheck.mjs`, about 15 s once its packages
  are cached) installs every module and runs the project's own typecheck, which every project runs after an update. The full self-test (`npm test`) is the owner's: they run it after several releases.
- **Review before every commit**: `npm run review` (`scripts/kitreview.mjs`) hands the uncommitted change to a fresh agent that
  had no part in it and looks for bugs only. Fix each finding, or tell the owner in plain words why it is not one. Say what it
  found in the report, even when it found nothing.
- **A change to a figure the kit prints** (the change, the plan, the board, the trouble spots: `payload/workflow/tools/lib/textfigure.mjs`
  and what draws with it): run it on a sample change and read it as the owner would. Text only, at most 100 characters wide, and
  only shapes whose lines cannot cross (a row of boxes, bars, a list). The kit makes no page and opens nothing.
- **A change to `/anatomy`, `/review` or `/spec`**: `npm run test:quality -- <scenario>` (`scripts/qualitytest.mjs`, costs tokens;
  `--list` names them) grades what the skill answers on a planted project; a score below the "was" it prints (that scenario's last run in
  `scripts/quality-scores.jsonl`) is a finding. Before a release, run every scenario once.
- **When a new Claude model ships, or every six months**: `npm run test:quality -- --bare` (CLAUDE.md and the skills cut to their
  front matter) beside a normal run. Where the bare score holds, the text no longer buys a better answer: cut it, then check the
  cut with `--without <file>`. With it, `npm run cost -- --unused` on a project names what is carried and never used.

## A release
`npm run typecheck` is clean first: a release that fails it breaks every project's gate after the update. Two commits: the change ("What changed for the person using the kit", then why), then "Kit X.Y.Z: ..." with `CHANGELOG.md`,
`VERSION` and the version in `README.md`. An annotated tag `vX.Y.Z` on the release commit, with its subject. Push only when the
owner says so. Commit messages end with the co-author line the conversation gives.
