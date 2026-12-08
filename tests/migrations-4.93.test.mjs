// Kit 4.93.0: the pages an older kit made in workflow/specs are removed, and nothing else there.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pagesGone from '../migrations/4.93.0-pages-gone.mjs';

describe('4.93.0 the pages the kit made', () => {
  it('removes the board, the trouble maps and the change and plan pages, keeps every other file, and runs once', () => {
    const target = mkdtempSync(join(tmpdir(), 'pages-gone-'));
    try {
      const dir = join(target, 'workflow', 'specs');
      mkdirSync(dir, { recursive: true });
      for (const f of ['board.html', 'trouble.html', 'trouble-12.html', 'maps.change.html', 'maps.picture.html', 'maps.md', 'maps.brief.txt', 'onboard.html', 'maps.try.ts']) writeFileSync(join(dir, f), 'x');
      const first = pagesGone.run({ target });
      assert.match(first.said[0], /^removed 5 pages an older kit made in workflow\/specs/);
      assert.deepEqual(readdirSync(dir).sort(), ['maps.brief.txt', 'maps.md', 'maps.try.ts', 'onboard.html']);
      assert.deepEqual(pagesGone.run({ target }).said, []);
      assert.deepEqual(pagesGone.run({ target: join(target, 'nowhere') }).said, [], 'a project with no specs folder says nothing');
    } finally { rmSync(target, { recursive: true, force: true }); }
  });
});
