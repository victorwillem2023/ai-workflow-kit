// Kit 4.100.0: the gate's *licences* check, every outside host and data file on a list that says whether a product for others
// may use it. A new project starts with an empty list (the default), so a gap fails from the pilot phase on. A project updated
// to this kit has used its data for a while: it gets no list ("licences": null in workflow/config/security.json), which the
// gate says as advice in every phase, until npm run licences -- --draft writes one to fill in. Runs once, so the owner's list stays.
// (During an update the settings sit in workflow/config.json, the defaults merged in, until the installer splits them into the
// folder again; the folder's security.json still holds what the project had.)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CONFIG_DIR, LEGACY } from '../payload/workflow/tools/lib/config.mjs';
import { rewriteJson } from '../install-config.mjs';

export default {
  version: '4.100.0',
  what: 'the licences of what the app uses',
  phase: 'config',
  run({ target }) {
    const at = join(target, LEGACY), own = join(target, CONFIG_DIR, 'security.json');
    if (!existsSync(at)) return { said: [] };
    try {
      if (existsSync(own) && 'licences' in JSON.parse(readFileSync(own, 'utf8'))) return { said: [] };
      const was = readFileSync(at, 'utf8').replace(/\r\n/g, '\n');
      const cfg = JSON.parse(was);
      if (Array.isArray(cfg.licences) && cfg.licences.length) return { said: [] }; // a list already written by hand
      writeFileSync(at, rewriteJson(was, { ...cfg, licences: null }));
    } catch { return { said: [] }; }
    return { said: ['the gate now asks whether everything the app uses that someone else made (map tiles, heights, datasets, an API, fonts) may be used in a product for others: npm run licences -- --draft lists them to check (workflow/guides/LICENCES.md); until then it is advice'] };
  },
};
