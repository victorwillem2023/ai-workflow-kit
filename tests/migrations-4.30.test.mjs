// Kit 4.30.0's update step: `anatomy.flows` become `seams` (migrations/4.30.0-seams.mjs).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { flowsToSeams } from '../migrations/4.30.0-seams.mjs';

describe('kit 4.30.0: the anatomy flows become seams', () => {
  it('moves each flow to a seam of the same name with its files (still counted), values and flags, keeps the other anatomy settings, and runs once', () => {
    const r = flowsToSeams('{\n  "anatomy": {\n    "every": 30,\n    "flows": {\n      "by-bike": { "files": ["src/bike/**"], "values": ["mtb"], "flags": ["isBike"] },\n      "trail": ["src/trail/**"]\n    }\n  }\n}\n');
    const cfg = JSON.parse(r.text);
    assert.deepEqual([r.moved, r.had], [['by-bike', 'trail'], []]);
    assert.deepEqual(cfg.anatomy, { every: 30 });
    assert.deepEqual(cfg.seams, [
      { name: 'by-bike', interface: null, implementations: [], files: ['src/bike/**'], values: ['mtb'], flags: ['isBike'] },
      { name: 'trail', interface: null, implementations: [], files: ['src/trail/**'] },
    ]);
    assert.equal(flowsToSeams(r.text), null);
  });
  it('leaves a seam the project already has, and a config with no flows', () => {
    const r = flowsToSeams('{ "anatomy": { "flows": { "sport": ["src/x/**"] } }, "seams": [{ "name": "sport", "interface": "src/sport.ts" }] }');
    assert.deepEqual(JSON.parse(r.text), { seams: [{ name: 'sport', interface: 'src/sport.ts' }] });
    assert.deepEqual([r.moved, r.had], [[], ['sport']]);
    assert.equal(flowsToSeams('{ "anatomy": { "every": 60 } }'), null);
    assert.equal(flowsToSeams('{}'), null);
  });
});
