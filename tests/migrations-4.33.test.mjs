// Kit 4.33.0: docs/ARCHITECTURE.md gets the generated contracts block at the top of *Rules and where each lives*.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { addContractsBlock } from '../migrations/4.33.0-contracts.mjs';
import { contractRows } from '../payload/workflow/tools/lib/contracts.mjs';
import { blockMakers, fillBlocks } from '../payload/workflow/tools/lib/docblocks.mjs';

const doc = '# Architecture\n\n## Rules and where each lives\nA rule has one home.\n\n| Rule | Its home |\n|---|---|\n| a | b |\n\n## Next\n';

describe('4.33.0 contracts block', () => {
  it('goes before the table, filled as npm run map fills it, so the map check passes at once', () => {
    const out = addContractsBlock(doc);
    assert.ok(out.indexOf('<!-- generated: contracts -->') < out.indexOf('| Rule | Its home |'));
    assert.ok(out.includes(contractRows({ results: [] })));
    assert.equal(fillBlocks(out, blockMakers({})), out);
  });
  it('runs once, keeps CRLF, and leaves a doc without the section alone', () => {
    assert.equal(addContractsBlock(addContractsBlock(doc)), null);
    assert.equal(addContractsBlock('# Architecture\n\n## Layers\n'), null);
    const crlf = addContractsBlock(doc.replace(/\n/g, '\r\n'));
    assert.ok(!/[^\r]\n/.test(crlf));
    const last = addContractsBlock('# A\n\n## Rules and where each lives');
    assert.match(last, /## Rules and where each lives\n\nRules every kind/);
  });
});
