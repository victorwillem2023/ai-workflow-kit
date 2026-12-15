# Testing and verification: choosing checks that fit the change

Always run scripts first (`npm run verify -- --plan`), then use AI only for unresolved questions. Keep lasting checks for lasting risks, and never treat a planned check or a request for the owner to try something as a pass. Authoritative guides for sensitive work (`SENSITIVE.md`), legacy code (`TAKEOVER.md`), permissions (`PERMISSIONS.md`), data (`DATA.md`), and screens (`SCREENS.md`) still govern those areas.

## Rules for choosing checks
1. **Name the user-noticeable failure** and what would demonstrate it. Look for an existing check that would actually catch it (import reach alone does not prove an assertion covers the change). Reuse or extend it in place.
2. **Decide whether the risk needs lasting protection.** Write tests first for core behaviour changes, reproducible logic bugs, permissions, sensitive calculations, data integrity, and other required protections. Preserve critical walks, accessibility, and drills. One check can protect several outcomes.
3. **Pick the most direct method below.** Combine methods only for distinct risks (for example, a property catches inconsistent distances while one known distance catches wrong units).
4. **Run the check and the normal gate.** Report observed outcomes and any gaps. Agents may explain a different choice for an optional recommendation, but cannot waive a mandatory check.

| What could go wrong? | Start with | What stays? |
|---|---|---|
| A specific outcome is wrong | Named example with an independent expected value | One regression case when needed |
| Several known boundaries behave differently | Table of inputs and expected results | One readable parameterized test with named rows |
| A rule breaks for an unknown combination of inputs | Property over generated valid inputs and explicit edge cases | One property per independent rule |
| Exact answer is hard to predict, but a transformation has a predictable effect | Metamorphic check (for example, reversing a geometric path) | A reusable relation when the rule is stable |
| An internal rewrite changes results | Run existing checks before and after, compare representative outputs if needed | Temporary comparison unless the reference remains useful |
| A route, adapter, or database violates a boundary | Contract, refusal, or real database check at that boundary | Required cases, grouped where possible |
| Layout, copy, or documentation is wrong | Inspect rendered result, links, or affected widths | Usually just the result in the handover |
| A user journey breaks | Reuse a browser walk or explore the changed interaction | Critical journeys and required UI checks |
| A structural rule is broken | Type checker, linter, or gate rule (`workflow/config/rules.json`) | One rule when warranted |
| A change slows the app or shifts recommendations | Benchmark or compare on the same inputs (`npm run measure`) | Stable budgets or curated eval set when warranted |

## Levels and examples of distinct failures
| Level | What it checks | Distinct failure examples |
|---|---|---|
| **Rule** | Pure core logic: plain values in/out, no I/O or real clock | Wrong total, boundary off by one, asymmetric distance |
| **Edge** | Code talking to an outside service, using fakes or recorded replies | Bad payload, timeout, slow or failed upstream |
| **Data** | Queries, constraints, and migrations on the production engine | Missing tenant filter, broken constraint, lost row on migration |
| **Route** | In-memory app with fakes: status, shape, and refusals | Signed-out caller, another user's ID, forbidden role, bad input |
| **Screen** | DOM facts (labels, announced errors, keyboard) and UI state choices | Missing error announcement, broken keyboard focus |
| **Browser** | Critical offline journeys (`tests/smoke/`, `"critical": true`) | Broken sign-in or checkout flow on dev or built app |

Test a rule once where it lives. Higher levels verify wiring and boundaries rather than repeating every core edge case.

## Properties and metamorphic checks
Start with a **named table** for a handful of known boundaries. Choose a **property** when many input combinations exist and an independently justified invariant holds (never assume a mathematical property from a filename—a directed route planner need not be symmetric). Choose a **metamorphic relation** when only the effect of a transformation is known.
- Prefer installed tools (`fast-check` for TypeScript, `hypothesis` for Python, `proptest` for Rust, `go test -fuzz` for Go). Follow `workflow/guides/LICENCES.md` before adding a package. Without a generator, use representative boundary rows and state what remains untested.
- Bound normal runs by example count and input size; keep them offline and reproducible. Report the minimized counterexample and replay seed on failure. Keep a concrete regression row only when it protects a distinct boundary—do not save every generated failure as a separate test.
- Pair a property with a known answer when a trivial bug (such as always returning zero) would satisfy the relation. Worked example: `tests/property.example.ts` (when the testing module is installed).

## What not to test
- The framework, library, or language itself, or pass-through lines.
- Internal call order or mock counts; test observable outputs instead.
- Whole sentences of UI prose; check facts (numbers, units, states) or inspect rendered output.
- Code shape (file sizes, imports, folder layout): enforce those in `workflow/config/rules.json`, never in tests. A pure refactor proves itself with existing checks before and after.

## Names, data, and fakes
- Name tests in the present tense for user-visible behaviour ("caps an upload at 20 MB"). Join the feature's existing test file, never create a file per card.
- Write expected values explicitly—never compute them with the code under test. For sensitive files, derive values from the spec's *Sources* (`workflow/guides/SENSITIVE.md`).
- Build test objects with per-kind builders (`builders.example.ts`), pass a fixed `now` and seeded RNG, and never use real people's data (use `example.com`). Each test is independent.
- Fake only external I/O (network, clock, mail, payments), never app code. Unconfigured fakes must throw so tests stay offline. Contract-check fakes against recorded answers when available.

## The database in tests
Use the same engine as production (`data.example.ts`), build the schema from migrations on every run, and isolate each test with a rolled-back transaction or separate schema. Data-changing migrations need a round-trip test of pre-migration rows (`workflow/guides/DATA.md`). Route refusal pattern: `tests/security/routes.example.ts`.

## Flaky tests, speed, and measuring
Fix or delete flaky tests the day they appear—never re-run hoping for green or mark `skip`. Check real clocks (use the fake clock), shared state, fixed waits (flagged by the gate's `waits` check—wait on the condition via a shared helper), and unmocked network calls. The gate tracks `flaky:` until 10 consecutive passes.

Keep the suite within `testSeconds` (`workflow/config/gate.json`). Clean up growing or duplicated suites using `workflow/guides/TESTS-CLEANUP.md`. For rewrites or recommendation shifts, run a project script before and after and compare `results.json` with `npm run measure -- --compare <a> <b>` (or `--same` for strict parity).

## What the gate checks vs `/review`
- **Gate**: runs reached tests (or full suite where the graph is unknown), `untested`, `copies`, `waits`, `docs`, and policy checks.
- **`/review`**: checks whether assertions catch the intended failure, flags bent expectations, missing protection, and redundant assertions.
- **`npm run coverage`**: measured on demand or monthly in `/retro` to locate blind spots, never a quota to chase.
