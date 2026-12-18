// Installer, upgrades and harness regeneration with profiles: user config stays, generated files converge.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const kit = resolve(import.meta.dirname, '..');
const run = (cwd, cmd, args) => spawnSync(cmd, args, { cwd, encoding: 'utf8' });
const node = (cwd, ...args) => run(cwd, process.execPath, args);
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const profiles = {
  models: {
    sub: { model: 'sub-model', effort: 'providerDefault', available: true, local: false, timeoutSeconds: 420 },
    flash: { model: 'flash-model', opencode: 'vendor/flash-model', effort: 'providerDefault', local: false, timeoutSeconds: 420 },
    coder: { model: 'coder-model', opencode: 'local/coder-model', effort: 'high', local: true, timeoutSeconds: 180, variants: { high: 'high' }, contextTokens: 32768 },
  },
  assignments: {}, overrides: {}, defaultProfile: 'budget',
  profiles: {
    budget: {
      assignments: { work: 'flash', spec: 'flash', arch: 'flash', build: 'coder', debug: 'coder', review: 'flash' },
      overrides: { complexBuild: 'coder', repair: 'coder', escalation: 'flash', independentReview: 'flash' },
    },
    premium: {
      assignments: { work: 'sub', spec: 'sub', arch: 'sub', build: 'sub', debug: 'sub', review: 'flash' },
      overrides: { complexBuild: 'sub', repair: 'sub', escalation: 'sub', independentReview: 'flash' },
    },
  },
  retry: { enabled: true, maxRetries: 2, maxMinutes: 8, stopOnRepeatedFailure: true, stopOnRegression: true, targeted: { enabled: true, allowGeneratedTestRepair: true, maxFiles: 1, maxFeedbackChars: 4000, maxCompilerCorrections: 1 }, maxContinuations: 0 },
  localCoding: { maxEffort: 'high', maxOutputTokens: 8192, difficultRetry: { maxOutputTokens: 16384, maxUses: 1, on: ['outputTruncated', 'reasoningLimitWithFailure', 'progressWithFailures'] } },
};

test('fresh lean install ships build:loop and neutral models, harness follows variants, converges and fails stale checks', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'kit-models-install-'));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));
  run(dir, 'git', ['init', '-q', '-b', 'main']);
  git(dir, 'config', 'user.email', 'test@example.invalid');
  git(dir, 'config', 'user.name', 'Test');
  const inst = node(dir, join(kit, 'install.mjs'), dir, '--repo', 'o/app', '--lean');
  assert.equal(inst.status, 0, inst.stderr + inst.stdout);
  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  assert.equal(pkg.scripts['build:loop'], 'node workflow/tools/build-loop.mjs');
  const starterModels = readFileSync(join(dir, 'workflow/config/models.json'), 'utf8');
  assert.doesNotMatch(starterModels, /"profiles"/, 'ship neutral legacy starter, never personal profiles');
  writeFileSync(join(dir, 'workflow/config/models.json'), JSON.stringify(profiles, null, 2));
  // command pins are opt-in in the current harness (useChatModel: false)
  const projectFile = join(dir, 'workflow/config/project.json');
  const project = JSON.parse(readFileSync(projectFile, 'utf8'));
  project.harness = { ...project.harness, opencode: { ...(project.harness?.opencode ?? {}), useChatModel: false } };
  writeFileSync(projectFile, JSON.stringify(project, null, 2));
  const h1 = node(dir, 'workflow/tools/harness.mjs');
  assert.equal(h1.status, 0, h1.stderr + h1.stdout);
  const buildCmd = () => readFileSync(join(dir, '.opencode/commands/build.md'), 'utf8');
  assert.match(buildCmd(), /^model: local\/coder-model#high$/m);
  const opencode = readFileSync(join(dir, 'opencode.jsonc'), 'utf8');
  writeFileSync(join(dir, 'opencode.jsonc'), opencode.replace('// OpenCode for', '// owner note\n// OpenCode for'));
  const before = buildCmd();
  const h2 = node(dir, 'workflow/tools/harness.mjs');
  assert.equal(h2.status, 0, h2.stderr + h2.stdout);
  assert.equal(buildCmd(), before, 'regeneration twice makes no changes');
  assert.match(readFileSync(join(dir, 'opencode.jsonc'), 'utf8'), /owner note/, 'user-owned provider config kept');
  const chk = node(dir, 'workflow/tools/harness.mjs', '--check');
  assert.equal(chk.status, 0, chk.stderr + chk.stdout);
  // stale mapping is caught, then repaired by regeneration
  writeFileSync(join(dir, 'workflow/config/models.json'), JSON.stringify({ ...profiles, models: { ...profiles.models, coder: { ...profiles.models.coder, variants: { high: 'high2' } } } }, null, 2));
  const stale = node(dir, 'workflow/tools/harness.mjs', '--check');
  assert.equal(stale.status, 1, stale.stdout);
  assert.match(stale.stdout, /\.opencode[\\/]commands[\\/]build\.md/);
  assert.equal(node(dir, 'workflow/tools/harness.mjs').status, 0);
  assert.match(buildCmd(), /^model: local\/coder-model#high2$/m);
  const cli = node(dir, 'workflow/tools/models.mjs', 'profiles', '--json');
  assert.equal(cli.status, 0, cli.stderr);
  assert.equal(JSON.parse(cli.stdout).defaultProfile, 'budget');
  // update twice keeps owner models.json and converges
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'installed');
  const mine = readFileSync(join(dir, 'workflow/config/models.json'), 'utf8');
  const up1 = node(dir, join(kit, 'install.mjs'), dir, '--update');
  assert.equal(up1.status, 0, up1.stderr + up1.stdout);
  assert.equal(readFileSync(join(dir, 'workflow/config/models.json'), 'utf8'), mine, 'upgrade preserves the project model file');
  assert.match(readFileSync(join(dir, 'opencode.jsonc'), 'utf8'), /owner note/);
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '--allow-empty', '-m', 'after update');
  const up2 = node(dir, join(kit, 'install.mjs'), dir);
  assert.equal(up2.status, 0, up2.stderr + up2.stdout);
  assert.equal(git(dir, 'status', '--porcelain'), '', 'second update changes nothing');
});

test('minimal install omits build:loop; legacy and user-edited model files remain valid', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'kit-models-min-'));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));
  run(dir, 'git', ['init', '-q', '-b', 'main']);
  const inst = node(dir, join(kit, 'install.mjs'), dir, '--repo', 'o/app', '--profile', 'minimal');
  assert.equal(inst.status, 0, inst.stderr + inst.stdout);
  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  assert.equal(pkg.scripts['build:loop'], undefined);
  // lean install keeps an old legacy model file untouched and validates without profiles
  const dir2 = mkdtempSync(join(tmpdir(), 'kit-models-old-'));
  t.after(() => rmSync(dir2, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));
  run(dir2, 'git', ['init', '-q', '-b', 'main']);
  const lean = node(dir2, join(kit, 'install.mjs'), dir2, '--repo', 'o/app', '--lean');
  assert.equal(lean.status, 0, lean.stderr + lean.stdout);
  const legacyText = readFileSync(join(dir2, 'workflow/config/models.json'), 'utf8').replace('gemini-4-neon', 'my-model');
  writeFileSync(join(dir2, 'workflow/config/models.json'), legacyText);
  const legacy = node(dir2, 'workflow/tools/models.mjs', 'profiles', '--json');
  assert.equal(legacy.status, 0, legacy.stderr + legacy.stdout);
  const out = JSON.parse(legacy.stdout);
  assert.equal(out.defaultProfile, null);
  assert.equal(out.profiles[0].name, null);
  const upd = node(dir2, join(kit, 'install.mjs'), dir2, '--update');
  assert.equal(upd.status, 0, upd.stderr + upd.stdout);
  assert.equal(readFileSync(join(dir2, 'workflow/config/models.json'), 'utf8'), legacyText);
  assert.equal(JSON.parse(readFileSync(join(dir2, 'package.json'), 'utf8')).scripts['build:loop'], 'node workflow/tools/build-loop.mjs');
});
