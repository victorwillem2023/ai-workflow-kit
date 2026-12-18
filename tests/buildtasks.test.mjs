import test from 'node:test';
import assert from 'node:assert/strict';
import { sectionFilePaths, splitTasks, taskPrompt, taskPaths } from '../payload/workflow/tools/lib/buildtasks.mjs';
import { taskGuard } from '../payload/workflow/tools/lib/pi-budget.mjs';
import { validate, resolveProfile } from '../payload/workflow/tools/models.mjs';

const settings = { enabled: true, filesPerTask: 2, maxTasks: 2 };
test('approved board paths keep order, skip duplicates and cannot grant a folder', () => {
  const scope = { allowedPaths: [], plans: ['#8\nGoal\n**Touches:** `src/c.ts`, `src/b.ts`, `src/a.ts`, `src/c.ts`'] };
  const tasks = splitTasks(scope, settings);
  assert.deepEqual(tasks, [['src/c.ts', 'src/b.ts'], ['src/a.ts']]);
  assert.doesNotMatch(taskPrompt(8, scope, tasks, 0), /src\/a\.ts/);
  assert.throws(() => taskPaths({ allowedPaths: ['src/'] }));
  assert.throws(() => taskPaths({ allowedPaths: ['../outside.ts'] }));
  assert.throws(() => taskPaths({ allowedPaths: [], plans: ['free text'] }));
  assert.equal(splitTasks(scope, null), null);
});

test('explicit extensionless files and nested instructions stay with their task', () => {
  const spec = '## Files that change\n- `Dockerfile` build\n  - Remove the old export\n- `src/a.ts` add\n  - Keep this\n## Tests\nShared';
  const scope = { allowedPaths: ['src/a.ts'], spec, plans: [] };
  const tasks = splitTasks(scope, { ...settings, filesPerTask: 1 });
  assert.deepEqual(tasks, [['Dockerfile'], ['src/a.ts']]);
  assert.doesNotMatch(taskPrompt(8, scope, tasks, 1), /Remove the old export/);
  assert.match(taskPrompt(8, scope, tasks, 1), /Keep this\n## Tests\nShared/);
  assert.deepEqual(taskPaths({ allowedPaths: [], plans: ['**Touches:** `LICENSE`, `Makefile`'] }), ['LICENSE', 'Makefile']);
  assert.throws(() => taskPaths({ allowedPaths: ['src/*.ts'] }));
  assert.throws(() => taskPaths({ allowedPaths: [], plans: ['Touches: src/a.ts, src/*.ts'] }));
  const result = taskGuard(['src/file.ts'], process.cwd(), { toolName: 'write', input: { path: 'src\\file.ts' } });
  assert.equal(!!result?.block, process.platform !== 'win32');
});

test('plain bullet paths without backticks are accepted alongside backticked paths', () => {
  const spec = '## Files that change\n- src/a.ts add\n- Dockerfile build\n- `src/b.ts`\n- None\n';
  assert.deepEqual(sectionFilePaths(spec), ['src/a.ts', 'Dockerfile', 'src/b.ts']);
  const scope = { allowedPaths: [], spec, plans: [] };
  assert.deepEqual(taskPaths(scope), ['src/a.ts', 'Dockerfile', 'src/b.ts']);
});

test('Pi blocks shell and edits outside the current task', () => {
  const guard = (toolName, path) => taskGuard(['file.ts'], process.cwd(), { toolName, input: { path } });
  assert.equal(guard('edit', './file.ts'), undefined);
  assert.equal(guard('write', 'other.ts').block, true);
  assert.equal(guard('edit', '../file.ts').block, true);
  assert.equal(guard('bash').block, true);
  assert.equal(guard('read', 'other.ts'), undefined);
});

test('profile overlays inherit limits and reject invalid task sizes', () => {
  const config = {
    models: { local: { model: 'writer', local: true, effort: 'medium', pi: 'local/model' } },
    assignments: { build: 'local' },
    localCoding: { maxEffort: 'high', maxOutputTokens: 4096, decomposition: settings },
    defaultProfile: 'small', profiles: { small: { localCoding: { decomposition: { filesPerTask: 1 } } } },
  };
  const d = resolveProfile(validate(config)).localCoding.decomposition;
  assert.deepEqual(d, { enabled: true, filesPerTask: 1, maxTasks: 2, maxPromptChars: 12000 });
  for (const bad of [{ filesPerTask: 0 }, { maxTasks: 65 }, { enabled: 'true' }, { maxPromptChars: -1 }, { agent: 'fixed' }]) {
    assert.throws(() => validate({ ...config, localCoding: { ...config.localCoding, decomposition: bad } }));
  }
});
