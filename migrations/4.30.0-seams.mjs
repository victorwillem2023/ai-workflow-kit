// Kit 4.30.0: the kinds an app has several of are declared once, as `seams` in workflow/config.json (workflow/tools/lib/seams.mjs),
// and the gate, anatomy and npm run health read them. Each `anatomy.flows` entry becomes a seam of the same name (its files as
// the seam's `files`, still counted, since a flow's files may hold shared steps; its values and flags kept), so the flows are
// named in one place; the interface, the kinds' own files, asks and door are the owner's to add. A config with no flows is only told how to get seams proposed.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { rewriteJson } from '../install-config.mjs';

/**
 * The config's text with `anatomy.flows` moved to `seams` ({ text, moved: [names], had: [names] }), or null when there is nothing
 * to move. `had`: flows a seam of the same name already stood for (anatomy read the seam, not the flow): their flow entry goes.
 */
export function flowsToSeams(text) {
  let cfg;
  try { cfg = JSON.parse(text); } catch { return null; }
  const flows = cfg?.anatomy?.flows;
  if (!flows || typeof flows !== 'object' || !Object.keys(flows).length) return null;
  const seams = Array.isArray(cfg.seams) ? [...cfg.seams] : [];
  const moved = [], had = [];
  for (const [name, v] of Object.entries(flows)) {
    if (seams.some((s) => s?.name === name)) { had.push(name); continue; }
    const files = Array.isArray(v) ? v : v?.files ?? [];
    seams.push({ name, interface: null, implementations: [], files, ...(v?.values?.length ? { values: v.values } : {}), ...(v?.flags?.length ? { flags: v.flags } : {}) });
    moved.push(name);
  }
  const { flows: _gone, ...anatomy } = cfg.anatomy;
  const { anatomy: _old, ...rest } = cfg;
  const next = { ...rest, ...(Object.keys(anatomy).length ? { anatomy } : {}), seams };
  return { text: rewriteJson(String(text).replace(/\r\n/g, '\n'), next), moved, had };
}

export default {
  version: '4.30.0',
  what: 'the kinds the app has several of, declared once as seams',
  phase: 'config',
  run({ target }) {
    const at = join(target, 'workflow', 'config.json');
    if (!existsSync(at)) return {};
    const text = readFileSync(at, 'utf8');
    const r = flowsToSeams(text);
    const propose = 'node workflow/tools/anatomy.mjs --seams proposes more from the code; each one the owner says yes to goes in "seams", and node workflow/tools/gate.mjs --update-baseline then stores today\'s counts (a new "door" with imports past it already: --allow-growth "<why>" takes them once)';
    if (r) {
      writeFileSync(at, r.text);
      const moved = r.moved.length ? `the anatomy flows are seams now (${r.moved.join(', ')}): add each one's interface file, its kinds' own files ("implementations"), its "asks" and its "door" with the owner; ` : '';
      const had = r.had.length ? `the anatomy flows ${r.had.join(', ')} are gone: a seam of the same name already stood for each; ` : '';
      return { said: [`workflow/config.json: ${moved}${had}${propose}`] };
    }
    let cfg = null;
    try { cfg = JSON.parse(text); } catch { return {}; }
    if (cfg?.seams?.length) return {};
    return { said: [`workflow/config.json has no seams yet (the kinds the app has several of, which the gate then keeps from spreading): ${propose}`] };
  },
};
