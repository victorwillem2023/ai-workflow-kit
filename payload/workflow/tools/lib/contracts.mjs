// Contract tests: a rule every kind of a seam keeps is one table-driven test in a contracts folder
// (`tests/contracts/<rule>.test.ts`), run over every kind. The gate reads the import graph: a contract test reaches every
// kind of its seam, or says `// skip: <kind>: <why>` for one, so a new kind that no contract reaches fails on arrival.
// A seam's kinds come from its `implementations` (kindsOf says how). A test names its seam with `// contract: <seam>`, or reaches the kinds
// of one seam only. It reaches what it imports, and on through index files and other files in a contracts folder (its table's
// helpers; index files, __init__.py and mod.rs). Its opening comment line is the rule, for the generated block in docs/ARCHITECTURE.md. Pure: no I/O here.
import { posix } from 'node:path';
import { matchesAny } from './glob.mjs';

const SEAM_LINE = /^[ \t]*(?:\/\/|\*|#)[ \t]*contract:[ \t]*([\w-]+)[ \t]*$/m; // `// contract: shape`, alone on its line
const SKIP_LINE = /^[ \t]*(?:\/\/|\*|#)[ \t]*skip:[ \t]*([^:\n]+?)[ \t]*:[ \t]*(.*?)[ \t]*$/gim;
const MIN_WHY = 8;
// a folder's front door: index.ts and the like, Python's __init__.py, Rust's mod.rs
const FRONT = /^(?:index\.[mc]?[jt]sx?|__init__\.py|mod\.rs)$/;

/** A file in a tests/contracts/ folder (the project's, or an app's: apps/web/tests/contracts/); another folder named contracts is not one. */
export const isContract = (f) => /(^|\/)tests\/contracts\//.test(f);

const stem = (f) => posix.basename(f).replace(/\.[^.]+$/, '');

/**
 * A seam's kinds among the project's files: [{ name, files }]. An entry is one kind (`src/loop.ts`, `src/oneway/**`), unless a
 * part of it has a single `*`: then each thing that part matches is one (`src/sports/*.ts` a kind per file, `src/sports/*\/**` per
 * folder; a helper beside the kinds is then listed apart or named exactly). A front door, the interface and tests are no kind.
 */
export function kindsOf(seam, paths, isTest = () => false) {
  const own = paths.filter((f) => !isTest(f) && f !== seam.interface);
  const groups = new Map(), taken = new Set();
  for (const entry of seam.implementations ?? []) {
    const segs = entry.split('/');
    const wild = segs.findIndex((s) => s.includes('*'));
    let cut = segs.findIndex((s) => s.includes('*') && s !== '**');
    if (cut >= 0 && segs.slice(0, cut).includes('**')) cut = -1; // a ** before it: the parts no longer line up
    for (const f of own.filter((x) => matchesAny(x, [entry]) && !taken.has(x))) {
      const parts = f.split('/');
      if (cut === parts.length - 1 && FRONT.test(parts[cut])) continue; // a front door, not a kind of its own
      const key = cut < 0 ? entry : parts.slice(0, cut + 1).join('/');
      // one kind: named by its file, or by the folder before the first wildcard
      const name = cut < 0 ? (wild < 0 ? stem(entry) : segs[wild - 1] ?? entry) : stem(parts[cut]);
      if (!groups.has(key)) groups.set(key, { key, name, files: [] });
      groups.get(key).files.push(f);
      taken.add(f);
    }
  }
  // two kinds of the same name (src/a/plan.ts, src/b/plan.ts) go by their paths
  const kinds = [...groups.values()];
  return kinds.map((k) => ({ name: kinds.filter((o) => o.name === k.name).length > 1 ? k.key : k.name, files: k.files }));
}

/** The files a test reaches: what it imports, and on through index files and files in a contracts folder. */
export function reachOf(imports, test) {
  const out = new Set(), queue = [test];
  while (queue.length) {
    const f = queue.shift();
    for (const to of imports.get(f) ?? []) {
      if (out.has(to) || to === test) continue;
      out.add(to);
      if (FRONT.test(posix.basename(to)) || isContract(to)) queue.push(to);
    }
  }
  return out;
}

/** The rule a contract test keeps: its opening comment's first line (past blank lines, a #! line and a 'use strict'). */
export function ruleOf(text) {
  for (const l of String(text ?? '').split(/\r?\n/)) {
    if (!l.trim() || /^#!/.test(l) || /^\s*(['"])use [\w ]+\1;?\s*$/.test(l)) continue;
    const m = /^\s*(?:\/\/+|\/\*+|\*|#+)\s*(.*?)\s*(?:\*\/)?\s*$/.exec(l);
    if (!m) return null;
    if (m[1] && !/^(contract|skip):/i.test(m[1])) return m[1];
  }
  return null;
}

/**
 * Every contract test against the seams: [{ test, rule, seam, kinds, checked, skipped, missing, problems }], and the seams with
 * two or more kinds that no contract reads (`uncovered`). `graph` is lib/graph.mjs buildGraph's (files and imports).
 */
export function contractsOf(graph, seams = [], isTest = () => false) {
  const paths = [...graph.files.keys()];
  const bySeam = new Map(seams.filter((s) => s?.name).map((s) => [s.name, { seam: s, kinds: kindsOf(s, paths, isTest) }]));
  const results = [];
  for (const test of paths.filter((f) => isTest(f) && isContract(f)).sort()) {
    const text = graph.files.get(test);
    const reach = reachOf(graph.imports, test);
    const problems = [];
    const named = SEAM_LINE.exec(text)?.[1];
    let entry = null;
    if (named) {
      entry = bySeam.get(named);
      if (!entry) problems.push(`names the seam "${named}", which workflow/config/code.json does not have (${[...bySeam.keys()].join(', ') || 'no seams yet'})`);
    } else {
      const hit = [...bySeam.values()].filter((e) => (e.seam.interface && reach.has(e.seam.interface)) || e.kinds.some((k) => k.files.some((f) => reach.has(f))));
      if (hit.length === 1) entry = hit[0];
      else if (hit.length) problems.push(`reaches the kinds of several seams (${hit.map((e) => e.seam.name).join(', ')}): say which it is for with a line "// contract: <seam>"`);
      else { results.push({ test, rule: ruleOf(text), seam: null, kinds: [], checked: [], skipped: [], missing: [], problems: [], loose: true }); continue; } // another kind of contract (an API's): said, never failed
    }
    const kinds = entry?.kinds ?? [];
    const skipped = [];
    SKIP_LINE.lastIndex = 0;
    for (const m of text.matchAll(SKIP_LINE)) {
      const name = m[1].trim(), why = m[2].trim();
      const kind = kinds.find((k) => k.name === name || k.files.includes(name));
      if (!entry) continue;
      if (!kind) { problems.push(`skips "${name}", which is no kind of ${entry.seam.name} (${kinds.map((k) => k.name).join(', ') || 'none yet'})`); continue; }
      if (why.length < MIN_WHY) { problems.push(`skips ${kind.name} without saying why: "// skip: ${kind.name}: <why this rule does not hold for it>"`); continue; }
      skipped.push({ kind: kind.name, why });
    }
    const isSkipped = (k) => skipped.some((s) => s.kind === k.name);
    const checked = kinds.filter((k) => !isSkipped(k) && k.files.some((f) => reach.has(f))).map((k) => k.name);
    const missing = kinds.filter((k) => !isSkipped(k) && !k.files.some((f) => reach.has(f))).map((k) => k.name);
    results.push({ test, rule: ruleOf(text), seam: entry?.seam.name ?? null, kinds: kinds.map((k) => k.name), checked, skipped, missing, problems });
  }
  const read = new Set(results.map((r) => r.seam).filter(Boolean));
  // a seam of several kinds by its values whose implementations read as one (`src/sports/**`): a `*` makes a kind per file or folder
  const lumped = [...bySeam.values()].filter((e) => e.kinds.length === 1 && (e.seam.values ?? []).length >= 2).map((e) => e.seam.name);
  const uncovered = [...bySeam.values()].filter((e) => e.kinds.length >= 2 && !read.has(e.seam.name)).map((e) => e.seam.name);
  return { results: results.filter((r) => !r.loose), loose: results.filter((r) => r.loose).map((r) => r.test), uncovered, lumped };
}

/** What fails: one line per problem, and per kind a contract neither reaches nor skips. */
export function contractProblems({ results }) {
  return results.flatMap((r) => [
    ...r.problems.map((p) => `${r.test} ${p}`),
    ...r.missing.map((k) => `${r.test} does not check ${k}, a kind of ${r.seam}: add it to the test's table (import it), or say "// skip: ${k}: <why this rule does not hold for it>"`),
  ]);
}

/** The generated block (docs/ARCHITECTURE.md, `<!-- generated: contracts -->`): one row per contract test. */
export function contractRows({ results }) {
  const ok = results.filter((r) => r.seam);
  if (!ok.length) return '_No contract tests yet: a rule every kind of a seam keeps is one test in `tests/contracts/<rule>.test.ts`, run over every kind (workflow/tools/README.md, *contracts*)._';
  const cell = (s) => String(s).replace(/\|/g, '\\|');
  return ['| Rule every kind keeps | Seam | Kinds it checks | Its test |', '|---|---|---|---|',
    ...ok.map((r) => `| ${cell(r.rule ?? '(no opening comment)')} | ${r.seam} | ${[...r.checked, ...r.skipped.map((s) => `not ${s.kind}: ${cell(s.why)}`)].join(', ') || 'none yet'} | \`${r.test}\` |`)].join('\n');
}
