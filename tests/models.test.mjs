// Verify editable workflow preferences without contacting a model provider.
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { readModels, resolve, validate } from '../payload/workflow/tools/models.mjs';
import { codexFiles } from '../payload/workflow/tools/lib/codex.mjs';
import { commandFile } from '../payload/workflow/tools/lib/harness.mjs';

test('stage choices and actual builder take precedence over defaults', () => {
  const c = readModels('starter');
  assert.equal(resolve(c, 'build').role, 'secondary');
  assert.equal(resolve(c, 'build', 'complexBuild').role, 'primary');
  assert.equal(resolve(c, 'ui', 'designBoard').effort, 'high');
  assert.equal(resolve(c, 'ui', 'browserIteration').role, 'secondary');
  assert.match(resolve(c, 'review').reason, /assumed/);
  assert.equal(resolve(c, 'review', 'independentReview', 'deep').role, 'secondary');
  assert.equal(resolve(c, 'review', undefined, c.models.secondary.model).role, 'primary');
  c.assignments.build = 'deep';
  assert.equal(resolve(c, 'review').role, 'secondary');
  assert.throws(() => resolve(c, 'review', undefined, 'unknown'));
  assert.throws(() => resolve(c, 'ui', 'complexBuild'));
});

test('independent review checks the actual model even for fixed reviewer roles', () => {
  const c = readModels('starter');
  const builder = resolve(c, 'build', 'complexBuild');
  const review = source => resolve(c, 'review', 'independentReview', source);
  assert.throws(() => review(), /requires builder/);
  assert.notEqual(review(builder.model).model, builder.model);
  c.overrides.independentReview = 'deep';
  assert.throws(() => review(builder.role), /must differ/);
  assert.throws(() => review('missing'), /Unknown builder/);
  assert.equal(review('secondary').role, 'deep');
});

test('listing shows how to request independent review without guessing the builder', () => {
  const run = (...args) => spawnSync(process.execPath, ['../payload/workflow/tools/models.mjs', ...args], { cwd: 'starter', encoding: 'utf8' });
  const list = run();
  assert.equal(list.status, 0, list.stderr);
  assert.match(list.stdout, /independentReview builder=/);
  assert.equal(run('review', 'independentReview').status, 1);
  assert.match(run('review', 'independentReview', 'builder=primary').stdout, /secondary/);
});

test('reject invalid routing before generating commands', () => {
  for (const change of [
    c => c.assignments.build = 'missing',
    c => delete c.assignments.review,
    c => c.models.primary.effort = 'typo',
    c => c.models.primary.opencode = 'no-provider',
    c => c.overrides.complexBuild = 'opposite',
    c => c.models.primary.model = c.models.secondary.model,
  ]) {
    const c = readModels('starter');
    change(c);
    assert.throws(() => validate(c));
  }
});

test('provider model pins are opt-in', () => {
  const c = readModels('starter');
  const plan = () => codexFiles([], () => '', c).get('.codex/agents/workflow-plan.toml');
  assert.doesNotMatch(plan(), /^model =/m);
  c.models.primary.codex = true;
  assert.ok(plan().includes(c.models.primary.model));
  assert.match(plan(), /effort = "medium"/);
  assert.match(commandFile('build', '', { commandModel: 'vendor/name#medium' }), /model: vendor\/name#medium/);
});
