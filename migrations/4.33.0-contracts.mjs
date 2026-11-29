// Kit 4.33.0: a rule every kind of a seam keeps is one contract test in tests/contracts/, run over every kind, and the gate's
// *contracts* check fails when a kind is neither checked nor skipped with a reason (workflow/tools/lib/contracts.mjs). Those rules
// are listed in docs/ARCHITECTURE.md by `npm run map`: this step adds the generated block at the top of *Rules and where each
// lives*, filled as map fills it with no contract yet, so the map check passes at once. A doc with the block already, or with
// no such section, is left as it is.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { contractRows } from '../payload/workflow/tools/lib/contracts.mjs';

const HEADING = /^##\s+Rules and where each lives\s*$/m;

/** The doc's text with the contracts block added before the section's first table or kinds line, or null when it needs none. */
export function addContractsBlock(text) {
  const t = String(text ?? '');
  if (/<!--\s*generated:\s*contracts\s*-->/.test(t)) return null;
  const head = HEADING.exec(t);
  if (!head) return null;
  const nl = t.includes('\r\n') ? '\r\n' : '\n';
  const after = head.index + head[0].length;
  const rest = t.slice(after);
  const next = /^(?:\||The kinds of case|##\s)/m.exec(rest);
  const at = after + (next ? next.index : rest.length);
  const block = ['Rules every kind of a seam keeps are each one test over every kind, in `tests/contracts/` (its opening line is the rule;',
    'the gate fails when a kind is neither checked nor skipped with a reason). Written by `npm run map`:',
    '<!-- generated: contracts -->', contractRows({ results: [] }), '<!-- /generated -->', '', ''].join(nl);
  const before = t.slice(0, at);
  // the section last, with no line break after it: the block starts on a line of its own
  const gap = next ? '' : before.endsWith(nl + nl) ? '' : before.endsWith(nl) ? nl : nl + nl;
  return before + gap + block + t.slice(at);
}

export default {
  version: '4.33.0',
  what: 'the rules every kind keeps, as contract tests',
  phase: 'before',
  run({ target }) {
    const said = [];
    const dir = join(target, 'tests', 'contracts');
    if (existsSync(dir) && readdirSync(dir).length) said.push('tests/contracts/ holds tests already: from now on one that imports a seam\'s kinds is read as a rule every kind keeps, and must reach each kind or skip it with a reason (npm run gate says which); one that imports none is left alone');
    const at = join(target, 'docs', 'ARCHITECTURE.md');
    const next = existsSync(at) ? addContractsBlock(readFileSync(at, 'utf8')) : null;
    if (!next) return said.length ? { said } : {};
    writeFileSync(at, next);
    return { said: [...said, 'docs/ARCHITECTURE.md: *Rules and where each lives* lists the contract tests now (a rule every kind of a seam keeps, one test in tests/contracts/ over every kind; npm run map writes the list)'] };
  },
};
