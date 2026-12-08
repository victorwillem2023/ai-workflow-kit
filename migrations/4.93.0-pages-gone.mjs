// Kit 4.93.0: the kit makes no pages any more (a change, a plan, the board and a card's trouble spots are figures in the
// answer). The pages older kits left in workflow/specs (ignored by git, made by a script) are removed, so none is opened by habit
// and read as the state of today.
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

/** A page an older kit made there: the board, a trouble-spot map, a change's or a plan's page. */
export const OLD_PAGE = /^(?:board|trouble(?:-\d+)?)\.html$|\.(?:change|picture)\.html$/;

export default {
  version: '4.93.0',
  what: 'the pages the kit made',
  phase: 'config',
  run({ target }) {
    const dir = join(target, 'workflow', 'specs');
    if (!existsSync(dir)) return { said: [] };
    const old = readdirSync(dir).filter((f) => OLD_PAGE.test(f));
    for (const f of old) rmSync(join(dir, f), { force: true });
    return { said: old.length ? ['removed ' + old.length + (old.length === 1 ? ' page' : ' pages') + ' an older kit made in workflow/specs: a change, the board and a card\'s trouble spots are now figures in the answer, and nothing opens in a browser'] : [] };
  },
};
