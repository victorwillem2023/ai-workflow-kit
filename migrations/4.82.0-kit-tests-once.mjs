// Kit 4.82.0: the gate's whole suite (commands.testAll) is the project's own tests only. The kit's own tests (workflow/tests)
// run when the kit's files change, an update above all, beside the project's (lib/testplan.mjs), never in every whole-suite run.
// A testAll as kit 4.77-4.81 wrote it becomes `npm test` (in workflow/config/gate.json it goes, so the default holds); one the
// project wrote stays. A size or ratchet glob naming .css or .html counts those files now: the report says to take the new baseline.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { rewriteJson } from '../install-config.mjs';

export const OLD_ALL = 'npm test && npm run test:kit', NEW_ALL = 'npm test';

/** The settings object without the old testAll: null when it has none. `drop`: take the key out (the default is then used). */
export function withoutKitSuite(c, drop) {
  if (c?.commands?.testAll !== OLD_ALL) return null;
  const { testAll: _old, ...rest } = c.commands;
  const commands = drop ? rest : { ...rest, testAll: NEW_ALL };
  const { commands: _c, ...others } = c;
  return Object.keys(commands).length ? { ...others, commands } : others;
}

export default {
  version: '4.82.0',
  what: "the kit's own tests leave the whole suite",
  phase: 'config',
  run({ target }) {
    let changed = false;
    for (const [file, drop] of [[join(target, 'workflow', 'config.json'), false], [join(target, 'workflow', 'config', 'gate.json'), true]]) {
      if (!existsSync(file)) continue;
      const was = readFileSync(file, 'utf8');
      let now;
      try { now = withoutKitSuite(JSON.parse(was), drop); } catch { continue; }
      if (!now) continue;
      writeFileSync(file, rewriteJson(was.replace(/\r\n/g, '\n'), now));
      changed = true;
    }
    const said = changed ? [`settings: the gate's whole suite is ${NEW_ALL}; the kit's own tests run when the kit's files change (an update), not in every whole-suite run`] : [];
    // a size or ratchet glob that names a stylesheet or page did nothing before: it counts them now, so today's numbers go in the baseline
    const named = [join(target, 'workflow', 'config.json'), join(target, 'workflow', 'config', 'rules.json')].flatMap((f) => {
      try { const c = JSON.parse(readFileSync(f, 'utf8')); return [...(c.size?.include ?? []), ...(c.ratchets ?? []).flatMap((r) => r.include ?? [])]; } catch { return []; }
    }).filter((g) => /[.{,](?:css|scss|less|html?)(?![\w-])/.test(g));
    if (named.length) said.push(`settings: ${[...new Set(named)].join(', ')} now count${named.length === 1 ? 's' : ''} stylesheets and pages too (the size and pattern checks read them since 4.82): run node workflow/tools/gate.mjs --update-baseline --allow-growth "stylesheets counted since kit 4.82" once, so today's numbers are the baseline`);
    return { said };
  },
};
