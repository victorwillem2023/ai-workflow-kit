# {{PROJECT}}: architecture

How the parts fit. `/setup` writes the first version; a change to the layers or the flow updates it in the same commit.
The file-by-file map is `docs/MAP.md` (generated: `npm run map`).

## Layers
<!-- covers new files: src/*/CLAUDE.md -->
<one line per folder: what lives there and what it does.>

What each may import (made from `boundaries` in workflow/config/rules.json by `npm run map`, enforced by the gate):
<!-- generated: layers -->
<!-- /generated -->

## How a request flows
<step by step, with the file that does each step>

## Flows and their jobs
A flow is one path through the app from what someone asks to what they get (a search, a checkout, a plan for a kind of
outing). Its jobs are the steps it takes, in order, and each job has one home: one file and function. Each flow has a page,
`docs/anatomy/<flow>.md` (the shape: `docs/anatomy/README.md`): its jobs in order, each one's home, and the end state. A second
home for a job, or a new job, is a design question for the owner, never a patch (`/spec` drafts two designs for it). A step
every flow shares does not ask which flow it is in: what differs lives in the flow's own job, and a ratchet in
`workflow/config/` counts the patterns that ask (`if (plan === 'pro')`, `shape === 'summit'`) so their number only goes down.

| Flow | Its page | Starts at |
|---|---|---|
| <the flow, in the user's words> | `docs/anatomy/<flow>.md` | <the route, command or screen> |

## Rules and where each lives
A rule is something every feature must keep to (how a total is worked out, what counts as valid input, who may see what). Each
has one home. Before a fix, find the rule here and change it in its home (`CLAUDE.md`, *Fix it where the rule lives*). The last
column is honest about copies that exist: each is work to do, not a pattern to follow.
A row stays short: its home, the check that holds it, and who keeps to it as a folder or a pattern (`src/web/**/*.tsx`), never a
list of files. A list grows with every feature, nobody reads it, and every agent pays for it; the gate gives an advice line
when a cell grows past about 200 characters.

Rules every kind of a seam keeps are each one test over every kind, in `tests/contracts/` (its opening line is the rule;
the gate fails when a kind is neither checked nor skipped with a reason). Written by `npm run map`:
<!-- generated: contracts -->
_No contract tests yet: a rule every kind of a seam keeps is one test in `tests/contracts/`, run over every kind (workflow/tools/README.md, *contracts*)._
<!-- /generated -->

The kinds of case a rule can be shared by: <the kinds this app has, for example: a new item, an edit, an import; signed in, guest>

| Rule | Its home | Its check | Who keeps to it | Copies today |
|---|---|---|---|---|
| <the rule, in plain words> | <the file, and the function> | <the test or gate check that fails when it is broken> | <a folder or a pattern, never a list> | <none, or where the copy is> |

## Where state lives
<memory, browser storage, database, files; who writes and who reads>

## Outside services
Each one with its failure plan (`workflow/guides/COMMON.md`, *When an outside service fails*):
| Service | For | Time limit | Retries | Fallback | What people see when it fails | Its quota | Drill test |
|---|---|---|---|---|---|---|---|
| <name, the file that talks to it> | <what it does for us> | <ms> | <n, or none: not safe to repeat> | <none, or what answers> | <the plan's message> | <none, or the limit> | <the test that cuts it off> |
