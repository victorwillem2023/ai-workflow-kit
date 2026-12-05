// Kit 4.77.0: the gate stops wasting time. Measured on a real project: a quarter of its ships ran the whole suite, half of those
// because a file the kit's own unused.mjs writes (workflow/tools/unused-baseline.json) was "unknown" to the import graph, and the
// kit's own tests (workflow/tests) were most of that time. So:
//  - ignoreChanged gets the kit-written baselines and workflow/names.json (a project with the kit's list gets the new one
//    from the defaults; one with its own list gets the two added);
//  - npm test and test:full run only the project's own tests (the kit's: npm run test:kit), when still as the kit wrote them,
//    and the gate's whole suite (commands.testAll) runs both;
//  - the audit check runs when package.json or the lock changes (and with --all), when still as the kit wrote it.
// A command or check the project changed is its own and stays, and the report says so.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { rewriteJson } from '../install-config.mjs';

const NODE = 'node --disable-warning=ExperimentalWarning --import tsx --import ./workflow/tools/lib/testnet.mjs --test';
const QUIET = '--test-reporter=./workflow/tools/lib/quiet-reporter.mjs';
const BOTH = '"{tests,workflow/tests}/**/*.test.ts"', OWN = '"tests/**/*.test.ts"';
/** package.json's test scripts as kit 4.2-4.76 wrote them, and as they are now. */
export const OLD_SCRIPTS = { test: `${NODE} ${QUIET} ${BOTH}`, 'test:full': `${NODE} ${BOTH}` };
export const NEW_SCRIPTS = { test: `${NODE} ${QUIET} ${OWN}`, 'test:full': `${NODE} ${OWN}` };
export const OLD_ALL = 'npm test', NEW_ALL = 'npm test && npm run test:kit';
export const OLD_AUDIT = { name: 'audit', command: 'npm audit --audit-level=high --omit=dev', all: true };
export const NEW_AUDIT = { name: 'audit', command: 'npm audit --audit-level=high --omit=dev', when: ['package.json', 'package-lock.json'] };
/** The kit's ignoreChanged up to 4.76 (workflow/config.json as it was before the folder), and the globs it gains. */
const OLD_IGNORE = ['docs/**', '**/*.md', '.claude/**', 'workflow/specs/**', '.gitignore', 'workflow/levels.json', 'workflow/tools/baseline.json'];
const NEW_IGNORE = ['docs/**', '**/*.md', '.claude/**', 'workflow/specs/**', '.gitignore', 'workflow/config/**', 'workflow/levels.json', 'workflow/tools/*baseline.json', 'workflow/names.json'];
const ADDED = ['workflow/tools/*baseline.json', 'workflow/names.json'];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const settings = (g) => (g === 'workflow/config.json' ? 'workflow/config/**' : g);

/** Reads a JSON file, applies `change` (the new object, or null), writes it back keeping its layout; true when written. */
function rewrite(at, change) {
  if (!existsSync(at)) return false;
  const was = readFileSync(at, 'utf8');
  let obj;
  try { obj = JSON.parse(was); } catch { return false; }
  const now = change(obj);
  if (!now) return false;
  writeFileSync(at, rewriteJson(was.replace(/\r\n/g, '\n'), now));
  return true;
}

/** The project's ignoreChanged with the new globs: the kit's own list (as any version wrote it) becomes the new one; a list of
 *  the project's own gets the two added; null when there is nothing to add. */
export function withIgnored(list) {
  if (!Array.isArray(list)) return null;
  const mine = new Set(list.map(settings));
  const kits = [OLD_IGNORE, [...OLD_IGNORE, 'workflow/config/**']].some((k) => k.length === mine.size && k.every((g) => mine.has(g)));
  if (kits) return NEW_IGNORE;
  const add = ADDED.filter((g) => !list.includes(g));
  return add.length ? [...list, ...add] : null;
}

export default {
  version: '4.77.0',
  what: 'the gate stops wasting time',
  phase: 'config',
  run({ target }) {
    const said = [];
    let kept = [], ownOnly = false;
    rewrite(join(target, 'package.json'), (p) => {
      const names = Object.keys(OLD_SCRIPTS).filter((n) => p.scripts?.[n] === OLD_SCRIPTS[n]);
      ownOnly = [OLD_SCRIPTS.test, NEW_SCRIPTS.test].includes(p.scripts?.test);
      kept = Object.keys(OLD_SCRIPTS).filter((n) => p.scripts?.[n] && p.scripts[n] !== OLD_SCRIPTS[n] && p.scripts[n] !== NEW_SCRIPTS[n] && p.scripts[n].includes('workflow/tests'));
      if (!names.length) return null;
      said.push(`package.json: npm ${names.map((n) => (n === 'test' ? 'test' : `run ${n}`)).join(' and ')} run only the project's own tests; the kit's own are npm run test:kit (the gate runs them when the kit changed)`);
      return { ...p, scripts: { ...p.scripts, ...Object.fromEntries(names.map((n) => [n, NEW_SCRIPTS[n]])) } };
    });
    if (kept.length) said.push(`package.json: ${kept.join(' and ')} left as you wrote ${kept.length === 1 ? 'it' : 'them'}, still running the kit's own tests (workflow/tests) too: take "workflow/tests" out to make it quicker`);
    // (a project on workflow/config/ arrives here with the kit's new defaults already in: what it now holds is said too)
    rewrite(join(target, 'workflow', 'config.json'), (c) => {
      const ignoreChanged = withIgnored(c.ignoreChanged);
      const audit = Array.isArray(c.checks) && c.checks.some((x) => same(x, OLD_AUDIT));
      // the whole suite holds the kit's tests too, now that npm test runs only the project's own; a test script of the
      // project's own still runs them itself, so its whole suite stays npm test (not the kit's tests twice)
      const testAll = ownOnly && c.commands?.testAll === OLD_ALL ? NEW_ALL : !ownOnly && c.commands?.testAll === NEW_ALL ? OLD_ALL : null;
      const now = { ...c, ...(ignoreChanged ? { ignoreChanged } : {}), ...(testAll ? { commands: { ...c.commands, testAll } } : {}), ...(audit ? { checks: c.checks.map((x) => (same(x, OLD_AUDIT) ? NEW_AUDIT : x)) } : {}) };
      if (now.commands?.testAll === NEW_ALL) said.push(`settings: the gate's whole suite is ${NEW_ALL}`);
      if (ADDED.every((g) => now.ignoreChanged?.includes(g))) said.push(`settings: ${ADDED.join(' and ')} on ignoreChanged (a change there ran the whole suite)`);
      if (now.checks?.some((x) => same(x, NEW_AUDIT))) said.push('settings: the audit check runs when package.json or package-lock.json changes, and with --all (it ran only with --all)');
      return ignoreChanged || testAll || audit ? now : null;
    });
    return { said };
  },
};
