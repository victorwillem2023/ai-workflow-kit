// Kit 4.98.0: each module folder's CLAUDE.md gets what the module map says.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import step from '../migrations/4.98.0-module-notes.mjs';

describe('4.98.0 module notes', () => {
  it('writes the map part into module folders, keeps the owner\'s rules, and does nothing a second time', () => {
    const t = mkdtempSync(join(tmpdir(), 'mig498-'));
    mkdirSync(join(t, 'workflow/config'), { recursive: true });
    mkdirSync(join(t, 'src/core'), { recursive: true });
    mkdirSync(join(t, 'src/web'), { recursive: true });
    writeFileSync(join(t, 'workflow/config/rules.json'), JSON.stringify({ modules: { list: [{ name: 'core', path: 'src/core', tier: 0 }, { name: 'web', path: 'src/web', tier: 1, uses: ['core'] }, { name: 'x', path: ['src/x.ts'] }] } }));
    writeFileSync(join(t, 'src/core/CLAUDE.md'), '# src/core: notes\n\n- Rules here: pure.\n');
    const said = step.run({ target: t }).said;
    assert.match(said[0], /2 module folders/);
    assert.match(readFileSync(join(t, 'src/core/CLAUDE.md'), 'utf8'), /- Rules here: pure\.[\s\S]*|Module core[\s\S]*- Rules here/);
    assert.match(readFileSync(join(t, 'src/web/CLAUDE.md'), 'utf8'), /May use: core\./);
    assert.equal(existsSync(join(t, 'src/x.ts/CLAUDE.md')), false);
    assert.deepEqual(step.run({ target: t }).said, []);
  });
  it('makes the folder of a module the map names before its code exists, with its notes (approving one crashed)', () => {
    const t = mkdtempSync(join(tmpdir(), 'mig498-'));
    mkdirSync(join(t, 'workflow/config'), { recursive: true });
    writeFileSync(join(t, 'workflow/config/rules.json'), JSON.stringify({ modules: { list: [{ name: 'planner', path: 'src/planner', tier: 0 }] } }));
    assert.match(step.run({ target: t }).said[0], /1 module folders/);
    assert.match(readFileSync(join(t, 'src/planner/CLAUDE.md'), 'utf8'), /Module planner/);
  });
  it('says nothing for a project with no map', () => {
    const t = mkdtempSync(join(tmpdir(), 'mig498-'));
    assert.deepEqual(step.run({ target: t }).said, []);
  });
});
