// Kit 4.87.0: the critical walks (tests/smoke/<name>.json, "critical": true) run in every phase, prototype included. A project
// with screens (the ui module's walk script) and no critical walk yet is asked once, by the update's report, for its paths; one
// that has them is told they now run offline in every phase.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Whether a tests/smoke folder holds a walk marked critical. */
export function hasCriticalWalk(dir) {
  if (!existsSync(dir)) return false;
  return readdirSync(dir).some((f) => { try { return f.endsWith('.json') && JSON.parse(readFileSync(join(dir, f), 'utf8')).critical === true; } catch { return false; } });
}

export default {
  version: '4.87.0',
  what: 'critical walks in every phase',
  phase: 'config',
  run({ target }) {
    if (!existsSync(join(target, 'workflow', 'scripts', 'walk.mjs'))) return { said: [] };
    if (hasCriticalWalk(join(target, 'tests', 'smoke'))) return { said: ['the critical walks now run in every phase, prototype included, and fail when the page reaches another computer: run npm run starts once; a host the page cannot do without (a map\'s tiles, a font) goes in "starts.outside" in workflow/config/gate.json'] };
    return { said: ['ask the owner once: "Which three to five things must always work?" Each answer becomes a walk, tests/smoke/<name>.json with "critical": true: the gate walks them in every phase'] };
  },
};
