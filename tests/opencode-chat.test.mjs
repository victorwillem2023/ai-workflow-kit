import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

test('OpenCode inherits the interactive model and /work bypasses the Codex wrapper', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'kit-chat-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const harness = join(import.meta.dirname, '../payload/workflow/tools/harness.mjs');
  const run = (...args) => execFileSync(process.execPath, [harness, ...args], { cwd });
  const put = (path, data) => {
    mkdirSync(dirname(join(cwd, path)), { recursive: true });
    writeFileSync(join(cwd, path), typeof data === 'string' ? data : JSON.stringify(data));
  };
  const read = path => readFileSync(join(cwd, path), 'utf8');
  const project = opencode => put('workflow/config/project.json', {
    name: 'chat', harness: { opencode, gemini: false, codex: false, agentsMd: false },
  });
  execFileSync('git', ['init', '-q'], { cwd });
  project({});
  put('workflow/config/models.json', {
    models: { primary: { model: 'example', effort: 'providerDefault', opencode: 'vendor/example' } },
    assignments: { work: 'primary', build: 'primary', spec: 'primary', check: 'primary' },
  });
  for (const name of ['work', 'check', 'build']) {
    put(`.claude/skills/${name}/SKILL.md`, `---\nname: ${name}\ndescription: Example\n---\n`);
  }
  put('.agents/skills/work/SKILL.md', 'Run npm run models -- work');
  run();
  const work = () => read('.opencode/commands/work.md');
  assert.doesNotMatch(work(), /^(agent|model):|skill tool|npm run models/m);
  assert.match(work(), /read .*\.claude\/skills\/work\/SKILL\.md.*directly/i);
  assert.match(work(), /Skip the initial model lookup/);
  assert.match(work().replace('$ARGUMENTS', '8'), /Arguments: 8/);
  assert.doesNotMatch(read('.opencode/commands/build.md'), /^(agent|model):/m);
  assert.match(read('.opencode/commands/check.md'), /^agent: plan$/m);
  const cfg = JSON.parse(read('opencode.jsonc').replace(/^\/\/.*$/gm, ''));
  assert.equal(cfg.model, undefined);
  assert.deepEqual(cfg.agents.build, {});
  assert.deepEqual(cfg.agents.plan, {});
  assert.equal(cfg.agents.general.model, 'vendor/example');
  const existing = JSON.stringify({ ...cfg, agents: { build: { model: 'owner/pin' } } });
  put('opencode.jsonc', existing);
  run();
  run('--check');
  assert.equal(read('opencode.jsonc'), existing);
  assert.doesNotMatch(work(), /^(agent|model):/m);
  project({ useChatModel: false });
  run();
  assert.match(work(), /^agent: build$/m);
  assert.match(work(), /^model: vendor\/example$/m);
  run('--check');
});

