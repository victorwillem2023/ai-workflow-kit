// Kit 4.98.0: the folder tree is the module map, and each module folder's CLAUDE.md says what the map says about it (what the
// module is, what it may use, what it owns), so an agent reading a file there has it without opening the map. A project with a
// map gets that part written into each module folder's CLAUDE.md (a new file where there is none; the owner's rules kept).
// Modules still named as lists of files get theirs once they are folders (npm run arch -- --notes, or the approval that does it).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readConfig } from '../payload/workflow/tools/lib/config.mjs';
import { staleNotes, withModuleNote } from '../payload/workflow/tools/lib/modules.mjs';

export default {
  version: '4.98.0',
  what: 'a CLAUDE.md in each module folder',
  phase: 'config',
  run({ target }) {
    let map = null;
    try { map = readConfig(target).modules ?? null; } catch { return { said: [] }; }
    if (!map?.list?.length) return { said: [] };
    const read = (f) => (existsSync(join(target, f)) ? readFileSync(join(target, f), 'utf8') : null);
    const stale = staleNotes(map, read);
    for (const x of stale) { mkdirSync(join(target, x.folder), { recursive: true }); writeFileSync(join(target, x.file), withModuleNote(read(x.file), x.module, map, x.folder)); } // a module not made yet: its folder too
    return { said: stale.length ? [`wrote what the module map says into ${stale.length} module folders' CLAUDE.md (${stale.map((x) => x.file).join(', ')}): an agent reading a file there sees what the module may use and owns`] : [] };
  },
};
