import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { untestedDiagnostic, untestedFiles } from '../payload/workflow/tools/lib/structure.mjs';
import { levelOf, readLevels } from '../payload/workflow/tools/lib/levels.mjs';
import { matchesAny } from '../payload/workflow/tools/lib/glob.mjs';

describe('gate untested check behaviour across phases (Card 5)', () => {
  const graph = {
    imports: new Map([
      ['tests/billing.test.ts', ['src/core/billing.ts']],
      ['src/core/billing.ts', []],
      ['src/core/discount.ts', []],       // new untested business rule
      ['src/web/Banner.tsx', []],         // new presentation-only file
    ]),
  };
  const isTest = (f) => /^tests\/.*\.test\.ts$/.test(f);
  const include = ['src/**/*.ts', 'src/**/*.tsx'];
  const defaultIgnore = ['src/**/main.ts', 'src/**/index.ts', 'src/**/*.d.ts', 'src/variants/**'];

  it('flags both an untested business rule and a presentation-only file without inferring safety from filenames', () => {
    const isSource = (f) => matchesAny(f, include) && !matchesAny(f, defaultIgnore);
    const found = untestedFiles(graph, isSource, isTest);
    assert.deepEqual(found, ['src/core/discount.ts', 'src/web/Banner.tsx']);
  });

  it('advises in prototype and fails in pilot and production by default', () => {
    assert.equal(levelOf(readLevels(JSON.stringify({ phase: 'prototype' })), 'untested'), 'advise');
    assert.equal(levelOf(readLevels(JSON.stringify({ phase: 'pilot' })), 'untested'), 'fail');
    assert.equal(levelOf(readLevels(JSON.stringify({ phase: 'production' })), 'untested'), 'fail');
  });

  it('points to nearby feature tests and warns against import-only filler tests', () => {
    const msgRule = untestedDiagnostic('src/core/billing-discount.ts', ['tests/billing.test.ts', 'tests/other.test.ts']);
    assert.match(msgRule, /tests\/billing\.test\.ts/);
    assert.match(msgRule, /never add an import-only filler test/i);
    assert.match(msgRule, /untested\.ignore/);

    const msgView = untestedDiagnostic('src/web/Banner.tsx', ['tests/billing.test.ts']);
    assert.doesNotMatch(msgView, /tests\/billing\.test\.ts/);
    assert.match(msgView, /report a genuine mismatch/i);
  });

  it('allows narrow project-owned untested.ignore scope without exempting business rules', () => {
    const narrowIgnore = [...defaultIgnore, 'src/web/Banner.tsx'];
    const isSource = (f) => matchesAny(f, include) && !matchesAny(f, narrowIgnore);
    const found = untestedFiles(graph, isSource, isTest);
    assert.deepEqual(found, ['src/core/discount.ts']);
  });
});
