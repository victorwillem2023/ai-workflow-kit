// Pure retry-loop policy: accounting, failure comparison, difficult-retry triggers and targeted scope rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyProfileSwitch, chargeDispatch, compareResults, decide, dispatchPolicy, failureKey, initialState, normalizeMessage, remaining,
} from '../payload/workflow/tools/lib/buildpolicy.mjs';
import {
  assertionsPreserved, buildRepairPrompt, chooseTarget, redactSecrets, spanOfTest, validateInitialScope, validateRepairScope,
} from '../payload/workflow/tools/lib/buildrepair.mjs';
import { parseTestFailures } from '../payload/workflow/tools/lib/buildchecks.mjs';

const policy = (over = {}) => ({
  retry: { enabled: true, maxRetries: 2, maxMinutes: 8, stopOnRepeatedFailure: true, stopOnRegression: true, targeted: { enabled: true, allowGeneratedTestRepair: true, maxFiles: 1, maxFeedbackChars: 4000, maxCompilerCorrections: 1 }, maxContinuations: 0, ...(over.retry ?? {}) },
  localCoding: { maxEffort: 'high', maxOutputTokens: 8192, difficultRetry: { maxOutputTokens: 16384, maxUses: 1, on: ['outputTruncated', 'reasoningLimitWithFailure', 'progressWithFailures'] }, ...(over.localCoding ?? {}) },
});
const pick = { role: 'coder', local: true, effort: 'high', effectiveEffort: 'high' };
const failure = (testName, message = 'expected 1, got 2', extra = {}) => ({ check: 'tests', file: 'tests/a.test.js', test: testName, code: 'TEST_FAIL', message, expected: '1', actual: '2', kind: 'behavior', ...extra });
const checks = (failures, extra = {}) => ({ ok: failures.length === 0, failures, executed: ['typecheck', 'tests', 'lint', 'gate'], missingExecuted: [], ...extra });

test('failure keys ignore clocks, colors and temp paths while keeping check, test and diagnostics', () => {
  const a = failureKey(failure('a', '\x1b[31mExpected\x1b[0m 1 at /tmp/run-123/x.js at 2026-01-01T10:00:00Z'));
  const b = failureKey(failure('a', 'Expected 1 at /tmp/run-999/x.js at 2026-01-02T11:30:00Z'));
  assert.equal(a, b);
  assert.notEqual(a, failureKey(failure('b', 'Expected 1 at /tmp/run-999/x.js')));
  assert.doesNotMatch(normalizeMessage('\x1b[31mC:\\Users\\x\\a.js\x1b[0m'), /x\\a/);
});

test('retry accounting charges before dispatch, permits one build at zero retries and keeps counters across switches', () => {
  const now = 1000;
  let s = initialState({ card: '1', topic: 't', profile: 'budget', digest: 'd', specHash: 's', baseSha: 'b', policy: policy({ retry: { maxRetries: 0 } }), now });
  let c = chargeDispatch(s, { kind: 'initial' });
  assert.equal(c.ok, true);
  assert.equal(c.state.counters.dispatches, 1);
  s = c.state;
  c = chargeDispatch(s, { kind: 'repair' });
  assert.equal(c.ok, false);
  assert.equal(c.reason, 'budget');
  const full = initialState({ card: '1', topic: 't', profile: 'budget', digest: 'd', specHash: 's', baseSha: 'b', policy: policy(), now });
  let charged = chargeDispatch(full, { kind: 'initial' }).state;
  charged = chargeDispatch(charged, { kind: 'repair', raised: true }).state;
  assert.equal(charged.counters.repairs, 1);
  assert.equal(charged.counters.raised, 1);
  const switched = applyProfileSwitch(charged, policy({ retry: { maxRetries: 3 }, localCoding: { difficultRetry: { maxOutputTokens: 16384, maxUses: 3, on: ['progressWithFailures'] } } }), { now: now + 1000, profile: 'premium', digest: 'd2' });
  assert.equal(switched.counters.repairs, 1);
  assert.equal(switched.counters.raised, 1);
  assert.equal(remaining(switched, now + 1000).repairs, 1, 'looser profile cannot add repair slots');
  assert.equal(remaining(switched, now + 1000).raised, 0, 'looser profile cannot add raised uses');
  assert.ok(switched.limits.deadlineAt <= charged.limits.deadlineAt);
});

test('decide classifies repair, repeated failure, progress, regression and incomplete evidence', () => {
  const now = 1000;
  let s = initialState({ card: '1', topic: 't', profile: 'budget', digest: 'd', specHash: 's', baseSha: 'b', policy: policy(), now });
  s = chargeDispatch(s, { kind: 'initial' }).state;
  const first = decide({ state: s, policy: policy(), checks: checks([failure('a'), failure('b')]), now });
  assert.equal(first.action, 'repair');
  assert.equal(first.difficult, false);
  // save the first comparison state then repeat the same failures
  s.previousFailures = compareResults(s, checks([failure('a'), failure('b')])).curKeys;
  s.previousExecuted = ['typecheck', 'tests', 'lint', 'gate'];
  s.hadValidation = true;
  assert.equal(decide({ state: s, policy: policy(), checks: checks([failure('a'), failure('b')]), now }).reason, 'repeatedFailure');
  // strict subset is progress; it qualifies for the raised cap when the trigger is enabled
  const progress = decide({ state: s, policy: policy(), checks: checks([failure('a')]), now, evidence: { actionableFailure: true, remainingActionable: true } });
  assert.equal(progress.action, 'repair');
  assert.equal(progress.difficult, true);
  assert.deepEqual(progress.triggers, ['progressWithFailures']);
  // a newly failing previously green check is a regression
  const reg = decide({ state: s, policy: policy(), checks: checks([failure('a'), failure('c')]), now, evidence: { actionableFailure: true, remainingActionable: true } });
  assert.equal(reg.action, 'stop');
  assert.equal(reg.reason, 'regression');
  // green at the reasoning limit still goes to review
  const clean = decide({ state: s, policy: policy(), checks: checks([]), now, evidence: { reasoningLimit: true } });
  assert.equal(clean.action, 'review');
  // skipped/missing checks are never a pass
  const incomplete = decide({ state: s, policy: policy(), checks: checks([], { missingExecuted: ['gate'] }), now });
  assert.notEqual(incomplete.action, 'review');
  assert.equal(decide({ state: s, policy: policy(), checks: { ok: false, failures: [failure('a', 'timeout', { kind: 'timeout' })] }, now }).reason, 'timeout');
  assert.equal(decide({ state: s, policy: policy(), checks: checks([]), now, evidence: { providerFailure: 'quota' } }).reason, 'quota');
  assert.equal(decide({ state: s, policy: policy(), checks: { ok: false, failures: [], reportMissing: true }, now }).reason, 'missing-test-report');
});

test('difficult-retry triggers require explicit evidence and consume one raised use; zero slots stop', () => {
  const now = 1000;
  const baseState = () => {
    let s = initialState({ card: '1', topic: 't', profile: 'budget', digest: 'd', specHash: 's', baseSha: 'b', policy: policy(), now });
    s = chargeDispatch(s, { kind: 'initial' }).state;
    return s;
  };
  const s = baseState();
  // output cut-off permits an immediate raised retry
  const cut = decide({ state: s, policy: policy(), checks: checks([]), now, evidence: { providerFailure: 'truncated' } });
  assert.equal(cut.action, 'repair');
  assert.equal(cut.difficult, true);
  assert.deepEqual(cut.triggers, ['outputTruncated']);
  // explicit reasoning limit + actionable failure triggers; absent telemetry does not
  const reasoning = decide({ state: s, policy: policy(), checks: checks([failure('a')]), now, evidence: { reasoningLimit: true, actionableFailure: true, remainingActionable: true } });
  assert.equal(reasoning.difficult, true);
  assert.deepEqual(reasoning.triggers, ['reasoningLimitWithFailure']);
  const noTelemetry = decide({ state: s, policy: policy(), checks: checks([failure('a')]), now, evidence: { actionableFailure: true, remainingActionable: true } });
  assert.equal(noTelemetry.difficult, false);
  // multiple signals on one attempt still consume one raised use
  const prior = structuredClone(s);
  prior.previousFailures = [failureKey(failure('a')), failureKey(failure('b'))];
  prior.previousExecuted = ['typecheck', 'tests', 'lint', 'gate'];
  const both = decide({ state: prior, policy: policy(), checks: checks([failure('a')]), now, evidence: { reasoningLimit: true, actionableFailure: true, remainingActionable: true } });
  assert.equal(both.action, 'repair');
  assert.equal(both.difficult, true);
  assert.deepEqual(both.triggers, ['reasoningLimitWithFailure', 'progressWithFailures']);
  const chargedBoth = chargeDispatch(prior, { kind: 'repair', raised: both.difficult });
  assert.equal(chargedBoth.ok, true);
  assert.equal(chargedBoth.state.counters.raised, 1);
  const replay = chargeDispatch(chargedBoth.state, { kind: 'repair', raised: true });
  assert.equal(replay.ok, false);
  assert.equal(replay.reason, 'raised-budget');
  // raised budget exhausted: truncation stops incomplete instead of replaying at the same cap
  const spent = structuredClone(s); spent.counters.raised = 1;
  const exhausted = decide({ state: spent, policy: policy(), checks: checks([]), now, evidence: { providerFailure: 'truncated' } });
  assert.equal(exhausted.action, 'stop');
  assert.equal(exhausted.reason, 'incomplete');
  // disabled trigger does not raise
  const noTrigger = policy({ localCoding: { difficultRetry: { maxOutputTokens: 16384, maxUses: 1, on: ['progressWithFailures'] } } });
  const idle = decide({ state: s, policy: noTrigger, checks: checks([failure('a')]), now, evidence: { outputTruncated: true, actionableFailure: true, remainingActionable: true } });
  assert.equal(idle.difficult, false);
  // no repair slots stops with diagnosis, not a writer call
  const noSlots = structuredClone(s); noSlots.counters.repairs = 2;
  const diag = decide({ state: noSlots, policy: policy(), checks: checks([failure('a')]), now });
  assert.equal(diag.action, 'diagnose');
  assert.equal(diag.reason, 'budget');
  // a compiler error introduced by a targeted patch reverts and may use one compiler correction, never an extra slot
  const targeted = structuredClone(s); targeted.counters.repairs = 1;
  const cc = decide({ state: targeted, policy: policy(), checks: checks([failure('a', 'TS2322', { check: 'typecheck', kind: 'compiler' })]), now, evidence: { compilerErrors: [failure('a', 'TS2322', { check: 'typecheck', kind: 'compiler' })], lastDispatchKind: 'repair', rejectedSnippet: 'bad line', target: { kind: 'generatedTest', files: ['tests/g.test.js'], testName: 'a' } } });
  assert.equal(cc.action, 'compiler-correction');
  const zeroSub = policy({ retry: { targeted: { enabled: true, allowGeneratedTestRepair: true, maxFiles: 1, maxFeedbackChars: 4000, maxCompilerCorrections: 0 } } });
  const none = decide({ state: targeted, policy: zeroSub, checks: checks([failure('a', 'TS2322', { check: 'typecheck', kind: 'compiler' })]), now, evidence: { compilerErrors: [failure('a')], lastDispatchKind: 'repair', rejectedSnippet: 'bad line', target: { kind: 'generatedTest', files: ['tests/g.test.js'], testName: 'a' } } });
  assert.equal(none.action, 'stop');
  assert.equal(none.reason, 'regression');
});

test('dispatch policy keeps local effort under the ceiling and chooses base or difficult output caps', () => {
  assert.deepEqual(dispatchPolicy(policy(), pick, false), { ok: true, effort: 'high', effectiveEffort: 'high', cap: 8192, reason: 'base', ceiling: 'high' });
  assert.equal(dispatchPolicy(policy(), pick, true).cap, 16384);
  assert.equal(dispatchPolicy(policy(), pick, true).reason, 'difficultRetry');
  assert.equal(dispatchPolicy(policy(), { ...pick, effort: 'providerDefault' }, false).ok, false);
  assert.equal(dispatchPolicy(policy(), { ...pick, effort: 'xhigh' }, false).ok, false);
  assert.equal(dispatchPolicy(policy(), { ...pick, local: false }, false).cap, null);
});

test('targeted scope rejects sibling files, hidden files, protected files, weakened assertions and edits outside the test span', () => {
  const beforeText = `import assert from 'node:assert/strict';\nimport { test } from 'node:test';\n\ntest('late answer', async () => {\n  assert.equal(value, 200);\n  assert.equal(calls, 2);\n});\n\ntest('other', () => {\n  assert.equal(1, 1);\n});\n`;
  const fixed = beforeText.replace('assert.equal(value, 200);', 'assert.equal(value, 200);\n  assert.equal(second, 503);');
  const weakened = beforeText.replace('assert.equal(calls, 2);', 'assert.equal(calls, 1);');
  const skipped = beforeText.replace("test('late answer'", "test.skip('late answer'");
  assert.equal(assertionsPreserved(beforeText, fixed, 'late answer'), true);
  assert.equal(assertionsPreserved(beforeText, weakened, 'late answer'), false);
  assert.equal(assertionsPreserved(beforeText, skipped, 'late answer'), false);
  const span = spanOfTest(beforeText, 'late answer');
  assert.ok(span && span.end > span.start);
  const outside = fixed.replace("test('other'", "test('other changed'");
  const enc = (t) => ({ exists: true, content: Buffer.from(t).toString('base64') });
  const snap = (files) => ({ files: Object.fromEntries(Object.entries(files).map(([k, v]) => [k, v === null ? { exists: false } : enc(v)])) });
  const before = snap({ 'tests/g.test.js': beforeText, 'src/calc.js': 'export const x = 1;\n', 'tests/base.test.js': 'base\n' });
  const target = { kind: 'generatedTest', files: ['tests/g.test.js'], testName: 'late answer' };
  const baseArgs = { target, config: { tests: 'tests/**/*.test.js' }, generatedTests: new Set(['tests/g.test.js']), baselineTestFiles: new Set(['tests/base.test.js']), protectedPaths: ['workflow/config/**'], maxFiles: 1, allowGeneratedTestRepair: true };
  assert.equal(validateRepairScope({ ...baseArgs, before, after: snap({ 'tests/g.test.js': fixed, 'src/calc.js': 'export const x = 1;\n', 'tests/base.test.js': 'base\n' }) }).ok, true);
  assert.equal(validateRepairScope({ ...baseArgs, before, after: snap({ 'tests/g.test.js': fixed, 'src/calc.js': 'export const x = 2;\n', 'tests/base.test.js': 'base\n' }) }).reason, 'outside-scope');
  assert.equal(validateRepairScope({ ...baseArgs, before, after: snap({ 'tests/g.test.js': outside, 'src/calc.js': 'export const x = 1;\n', 'tests/base.test.js': 'base\n' }) }).reason, 'bytes-outside-span');
  assert.equal(validateRepairScope({ ...baseArgs, before, after: snap({ 'tests/g.test.js': weakened, 'src/calc.js': 'export const x = 1;\n', 'tests/base.test.js': 'base\n' }) }).reason, 'weakened-assertion');
  assert.equal(validateRepairScope({ ...baseArgs, before, after: snap({ 'tests/g.test.js': fixed, 'tests/hidden.js': 'x', 'src/calc.js': 'export const x = 1;\n', 'tests/base.test.js': 'base\n' }) }).reason, 'outside-scope');
  assert.equal(validateRepairScope({ ...baseArgs, before, after: snap({ 'tests/g.test.js': fixed, 'src/calc.js': 'export const x = 1;\n', 'tests/base.test.js': 'changed\n' }) }).reason, 'outside-scope');
  assert.equal(validateRepairScope({ ...baseArgs, allowGeneratedTestRepair: false, before, after: snap({ 'tests/g.test.js': fixed, 'src/calc.js': 'export const x = 1;\n', 'tests/base.test.js': 'base\n' }) }).reason, 'test-repair-disabled');
  const init = validateInitialScope({ before: snap({ 'src/calc.js': 'old' }), after: snap({ 'src/calc.js': 'new', 'tests/g.test.js': 'new', 'workflow/config/models.json': '{}', 'src/other.js': 'x' }), config: { tests: 'tests/**/*.test.js' }, allowedPaths: ['src/calc.js'], protectedPaths: ['workflow/config/**'], baselineTestFiles: new Set(['tests/base.test.js']), generatedTests: new Set() });
  assert.equal(init.reason, 'protected-file');
});

test('chooseTarget selects generated test only with independent green coverage, compiler files, and implicated production files', () => {
  const config = { tests: 'tests/**/*.test.js' };
  const after = { files: { 'src/calc.js': { exists: true, content: Buffer.from('x').toString('base64') }, 'tests/g.test.js': { exists: true, content: Buffer.from("test('late answer', () => {});\n").toString('base64') } } };
  const common = { config, generatedTests: new Set(['tests/g.test.js']), baselineTestFiles: new Set(['tests/base.test.js']), afterSnapshot: after, maxFiles: 1, allowGeneratedTestRepair: true };
  const gen = chooseTarget({ ...common, failures: [failure('late answer', 'bad', { file: 'tests/g.test.js' })] });
  assert.equal(gen.ok, true);
  assert.equal(gen.target.kind, 'generatedTest');
  assert.equal(gen.target.testName, 'late answer');
  assert.equal(chooseTarget({ ...common, baselineTestFiles: new Set(), failures: [failure('late answer', 'bad', { file: 'tests/g.test.js' })] }).reason, 'ambiguous');
  assert.equal(chooseTarget({ ...common, allowGeneratedTestRepair: false, failures: [failure('late answer', 'bad', { file: 'tests/g.test.js' })] }).reason, 'test-repair-disabled');
  const comp = chooseTarget({ ...common, failures: [failure('x', 'src/calc.js(1,1): error TS2322: bad', { check: 'typecheck', kind: 'compiler', file: 'src/calc.js' })] });
  assert.equal(comp.target.kind, 'compiler');
  assert.deepEqual(comp.target.files, ['src/calc.js']);
  const prod = chooseTarget({ ...common, failures: [failure('existing', 'wrong sum in src/calc.js', { file: 'tests/base.test.js' })] });
  assert.equal(prod.target.kind, 'production');
  assert.deepEqual(prod.target.files, ['src/calc.js']);
  // a compiler error in an unchanged/outside file is not authorized for repair
  assert.equal(chooseTarget({ ...common, failures: [failure('x', 'error', { check: 'typecheck', kind: 'compiler', file: 'src/consumer.js' })] }).reason, 'ambiguous');
  // a compiler error in a generated test obeys generated-test permissions and assertion preservation
  const genType = failure('x', 'error', { check: 'typecheck', kind: 'compiler', file: 'tests/g.test.js' });
  const genTarget = chooseTarget({ ...common, failures: [genType] });
  assert.equal(genTarget.ok, true);
  assert.equal(genTarget.target.kind, 'generatedTest');
  assert.equal(genTarget.target.testName, 'late answer');
  assert.equal(chooseTarget({ ...common, allowGeneratedTestRepair: false, failures: [genType] }).reason, 'test-repair-disabled');
});

test('repair prompt caps failure evidence, redacts secrets and never truncates requirements', () => {
  const prompt = buildRepairPrompt({
    taskText: 'REQUIREMENT-KEEP-ME '.repeat(20), target: { kind: 'production', files: ['src/calc.js'], testName: null, failures: [failure('a', 'token=ghp_' + 'a'.repeat(30) + ' ' + 'x'.repeat(5000))] },
    maxFeedbackChars: 200,
  });
  assert.ok(prompt.includes('REQUIREMENT-KEEP-ME'));
  assert.ok(prompt.includes('[evidence capped at 200 characters]'));
  assert.ok(!prompt.includes('ghp_'));
  assert.match(redactSecrets('Authorization: Bearer abc sk-1234567890'), /<redacted>/);
});

test('test failure parsing keeps parenthesized test names and redaction removes scheme-prefixed credentials', () => {
  const parsed = parseTestFailures('FAIL adds (positive numbers) (tests/calc.test.js:4)\nexpected 5, got 6\n', process.cwd());
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].test, 'adds (positive numbers)');
  assert.equal(parsed[0].file, 'tests/calc.test.js');
  assert.equal(parsed[0].line, 4);
  const redacted = redactSecrets('Authorization: Bearer supersecrettoken123 token: Bearer abcdef9876');
  assert.equal(redacted.includes('supersecrettoken123'), false);
  assert.equal(redacted.includes('abcdef9876'), false);
  assert.match(redacted, /Authorization=<redacted>/);
  assert.match(redacted, /token=<redacted>/);
});
