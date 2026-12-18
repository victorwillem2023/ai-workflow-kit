import test from 'node:test';
import assert from 'node:assert/strict';
import { validate, resolveRoute, preflightDispatch } from '../payload/workflow/tools/models.mjs';
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { piArgs, runPi } from '../payload/workflow/tools/lib/host-pi.mjs';
import { withBudget } from '../payload/workflow/tools/lib/pi-budget.mjs';
import { reviewerCommand } from '../payload/workflow/tools/lib/reviewer.mjs';

function example() {
  const role = { model: 'writer', pi: 'local/a', opencode: 'other/b', effort: 'medium', contextTokens: 32768, local: true };
  return {
    models: { first: { ...role, agent: 'pi' }, second: { ...role, agent: 'opencode', variants: { medium: 'normal' } } },
    assignments: { build: 'first' }, overrides: {},
    defaultProfile: 'standard', profiles: { standard: { assignments: { build: 'first' } }, alternate: { assignments: { build: 'second' } } },
    localCoding: { maxEffort: 'high', maxOutputTokens: 4096,
      difficultRetry: { maxOutputTokens: 8192, maxUses: 1, on: ['outputTruncated'] } },
  };
}

test('the profile selects a host and its binding, preserving the same model identity', () => {
  const c = example();
  validate(c);
  const a = resolveRoute(c, { task: 'build' });
  const b = resolveRoute(c, { task: 'build', profile: 'alternate' });
  const p = preflightDispatch(a, a.policy).request;
  const q = preflightDispatch(b, b.policy).request;
  assert.deepEqual([p.host, p.modelRef, p.variant, p.outputCap], ['pi', 'local/a', 'medium', 4096]);
  assert.deepEqual([q.host, q.modelRef], ['opencode', 'other/b#normal']);
  assert.equal(preflightDispatch(a, a.policy, { difficultRetry: true }).request.outputCap, 8192);
  assert.equal(preflightDispatch(a, a.policy, { inputTokens: 32000 }).ok, false);
  assert.ok(piArgs({ ...p, readOnly: true }).includes('--no-tools'));
  assert.ok(reviewerCommand(a).args.includes('--no-tools'));
  assert.ok(piArgs(p).includes('--no-session'));
  assert.ok(!piArgs(p).includes('--no-tools'));
});

test('missing or unsafe Pi bindings fail before launch', () => {
  for (const pi of [undefined, 'id', 'x/b&cmd']) {
    const c = example();
    c.models.first.pi = pi;
    assert.throws(() => validate(c), /Pi/);
  }
});

test('output budget preserves the protocol and other parameters', () => {
  assert.deepEqual(withBudget({ max_completion_tokens: 123, stream: true }, 8192), { max_completion_tokens: 8192, stream: true });
  assert.throws(() => withBudget({}, 1024));
});

test('Pi dispatch uses stdin, strips content and fails closed on a wrong model or unfinished tool call', async t => {
  const cwd = mkdtempSync(join(tmpdir(), 'kit pi '));
  t.after(() => rmSync(cwd, { force: true, recursive: true }));
  const bin = join(cwd, process.platform === 'win32' ? 'mock.cmd' : 'mock');
  writeFileSync(bin, process.platform === 'win32' ? '@echo off\r\nnode fixture.cjs %*\r\n' : '#!/bin/sh\nexec node fixture.cjs "$@"\n');
  chmodSync(bin, 0o755);
  writeFileSync(join(cwd, 'fixture.cjs'), `
    const input = require('fs').readFileSync(0,'utf8');
    if (input !== 'private' || process.argv.includes(input)) process.exit(1);
    console.log(JSON.stringify({ type: 'turn_start' }));
    console.log(JSON.stringify({ type: 'message_end', message: { role: 'assistant', provider: 'local',
      model: process.env.ID, stopReason: process.env.STOP, content: [input], usage: { output: 4, extra: input } } }));
  `);
  const run = (STOP, ID = 'a') => runPi({ cwd, bin, request: { modelRef: 'local/a' }, prompt: 'private',
    env: { ...process.env, STOP, ID }, timeoutMs: 10000 });
  const result = await run('stop');
  assert.equal(result.ok, true);
  assert.equal(result.stepStarts, 1);
  assert.doesNotMatch(JSON.stringify(result), /private/);
  assert.equal((await run('length')).truncated, true);
  assert.equal((await run('stop', 'wrong')).failure, 'model-mismatch');
  assert.equal((await run('toolUse')).ok, false);
});
