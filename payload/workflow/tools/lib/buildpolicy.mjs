// Pure build-loop accounting and decisions: retry slots, deadlines, failure comparison, difficult-retry triggers and stops.
import { EFFORT_RANK } from './modelconfig.mjs';

const stripAnsi = (s) => String(s ?? '').replace(/\x1b\[[0-9;]*m/g, '');
/** Normalizes volatile failure text: colors, temp paths, clock times and whitespace. */
export function normalizeMessage(message) {
  return stripAnsi(message)
    .replace(/[A-Za-z]:[\\/][^\s:]+|(?:^|\s)\/(?:tmp|var\/folders|private\/var)\/[^\s:]+/g, '<path>')
    .replace(/\b\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?\b/g, '<time>')
    .replace(/\b\d+\.\d+ ?(?:ms|s)\b/g, '<dur>')
    .replace(/\s+/g, ' ')
    .trim();
}
export function failureKey(f) {
  return [f.check ?? '', f.file ?? '', f.test ?? '', f.code ?? '', f.expected ?? '', f.actual ?? '', normalizeMessage(f.message)].join('|');
}
export function failureSet(failures = []) {
  return new Set(failures.map(failureKey));
}

export function initialState({ card, topic, profile, digest, specHash, baseSha, policy, now }) {
  return {
    version: 1,
    card: String(card),
    topic,
    profile: profile ?? null,
    profileDigest: digest,
    specHash,
    baseSha,
    baseline: null,
    lastGood: null,
    writerHistory: [],
    counters: { dispatches: 0, repairs: 0, raised: 0, compilerCorrections: 0 },
    limits: {
      maxRetries: policy.retry?.maxRetries ?? 0,
      maxUses: policy.localCoding?.difficultRetry?.maxUses ?? 0,
      maxCompilerCorrections: policy.retry?.targeted?.maxCompilerCorrections ?? 0,
      deadlineAt: now + (policy.retry?.maxMinutes ?? 0) * 60_000,
    },
    previousFailures: null,
    previousExecuted: [],
    hadValidation: false,
    history: [],
    reviewHistory: [],
    events: [],
    pending: null,
    status: 'running',
    stopReason: null,
  };
}

/** Remaining slots and time for a state against its pinned limits. */
export function remaining(state, now) {
  const c = state.counters, l = state.limits;
  return {
    repairs: Math.max(0, l.maxRetries - c.repairs),
    raised: Math.max(0, l.maxUses - c.raised),
    timeMs: Math.max(0, l.deadlineAt - now),
    dispatches: Math.max(0, (state.tasks?.length ?? 1) + l.maxRetries - c.dispatches),
  };
}

/** Profile switch keeps spent counters and writer history and may only tighten limits/deadline, never loosen them. */
export function applyProfileSwitch(state, newPolicy, { now, profile, digest }) {
  const next = structuredClone(state);
  const old = next.limits;
  const newMaxUses = newPolicy.localCoding?.difficultRetry?.maxUses ?? 0;
  next.profile = profile ?? null;
  next.profileDigest = digest ?? next.profileDigest;
  next.limits = {
    maxRetries: Math.min(old.maxRetries, newPolicy.retry?.maxRetries ?? 0),
    maxUses: Math.min(old.maxUses, newMaxUses),
    maxCompilerCorrections: Math.min(old.maxCompilerCorrections ?? 0, newPolicy.retry?.targeted?.maxCompilerCorrections ?? 0),
    deadlineAt: Math.min(old.deadlineAt, now + (newPolicy.retry?.maxMinutes ?? 0) * 60_000),
  };
  next.history.push({ type: 'profile-switch', at: now, profile, digest });
  return next;
}

/** Charges one dispatch before it starts; returns { ok, state, kind } or a stop reason without mutating input. */
export function chargeDispatch(state, { kind = 'repair', raised = false, compilerCorrection = false } = {}) {
  const next = structuredClone(state);
  const r = remaining(next, Date.now());
  if (next.pending) return { ok: false, reason: 'pending', state: next };
  if (kind === 'initial') {
    if (next.counters.dispatches !== 0) return { ok: false, reason: 'initial-already-used', state: next };
    next.counters.dispatches = 1;
  } else if (kind === 'task') {
    if (!next.tasks || next.taskIndex >= next.tasks.length || next.taskIndex !== next.counters.dispatches - next.counters.repairs)
      return { ok: false, reason: 'task-budget', state: next };
    next.counters.dispatches++;
  } else {
    if (next.counters.dispatches === 0) return { ok: false, reason: 'no-initial-dispatch', state: next };
    if (r.repairs <= 0) return { ok: false, reason: 'budget', state: next };
    next.counters.repairs += 1;
    next.counters.dispatches += 1;
  }
  if (raised) {
    if (r.raised <= 0) return { ok: false, reason: 'raised-budget', state: next };
    next.counters.raised += 1;
  }
  if (compilerCorrection) {
    if ((next.counters.compilerCorrections ?? 0) >= (next.limits.maxCompilerCorrections ?? 0)) return { ok: false, reason: 'compiler-budget', state: next };
    next.counters.compilerCorrections = (next.counters.compilerCorrections ?? 0) + 1;
  }
  return { ok: true, state: next, kind };
}

/** Compares the current failures with the previous candidate's failures and executed checks. */
export function compareResults(state, checks) {
  const curKeys = failureSet(checks.failures ?? []);
  const prev = state.previousFailures ? new Set(state.previousFailures) : null;
  const executed = new Set(checks.executed ?? []);
  const prevExecuted = new Set(state.previousExecuted ?? []);
  const introduced = prev ? [...curKeys].filter((k) => !prev.has(k)) : [];
  const resolved = prev ? [...prev].filter((k) => !curKeys.has(k)) : [];
  const repeated = Boolean(prev && curKeys.size > 0 && curKeys.size === prev.size && introduced.length === 0);
  const progressed = Boolean(prev && prev.size > 0 && curKeys.size > 0 && curKeys.size < prev.size && [...curKeys].every((k) => prev.has(k)));
  const failureCheck = new Map((checks.failures ?? []).map((f) => [failureKey(f), f.check ?? '']));
  const regressions = introduced.filter((k) => {
    const check = failureCheck.get(k);
    // a check that was actually executed before and was not failing is a previously green check
    return prevExecuted.has(check);
  });
  return { curKeys: [...curKeys], introduced, resolved, repeated, progressed, regressions, executed: [...executed] };
}

/** Selects a difficult-retry trigger from explicit evidence and verified progress; returns the matching trigger names. */
export function difficultTriggers({ policy, evidence = {}, comparison }) {
  const enabled = policy.localCoding?.difficultRetry?.on ?? [];
  const out = [];
  if (enabled.includes('outputTruncated') && evidence.outputTruncated === true) out.push('outputTruncated');
  if (enabled.includes('reasoningLimitWithFailure') && evidence.reasoningLimit === true && evidence.actionableFailure === true) out.push('reasoningLimitWithFailure');
  if (enabled.includes('progressWithFailures') && comparison?.progressed && comparison.regressions.length === 0 && evidence.remainingActionable === true) out.push('progressWithFailures');
  return out;
}

/**
 * Pure next-action decision after validation or a provider event.
 * Returns { action: 'review'|'repair'|'compiler-correction'|'diagnose'|'stop', reason, difficult?, triggers?, target? }.
 */
export function decide({ state, policy, checks, now, evidence = {} }) {
  const rem = remaining(state, now);
  if (now >= state.limits.deadlineAt) return { action: 'stop', reason: 'deadline' };
  if (state.pending) return { action: 'stop', reason: 'interrupted' };
  const comparison = compareResults(state, checks ?? {});
  const failures = checks?.failures ?? [];
  if (checks?.reportMissing) return { action: 'stop', reason: 'missing-test-report' };
  if (failures.some((f) => f.kind === 'timeout' || f.code === 'TIMEOUT')) return { action: 'stop', reason: 'timeout' };
  const complete = checks?.ok && failures.length === 0 && (checks?.missingExecuted ?? []).length === 0;
  if (evidence.providerFailure && evidence.providerFailure !== 'truncated') return { action: 'stop', reason: evidence.providerFailure };
  if (complete && !evidence.incomplete && evidence.providerFailure !== 'truncated') return { action: 'review', reason: 'checksPassed' };
  if (evidence.providerFailure === 'truncated') {
    if (!policy.localCoding?.difficultRetry || rem.raised <= 0 || rem.repairs <= 0) return { action: 'stop', reason: 'incomplete' };
    if (!(policy.localCoding.difficultRetry.on ?? []).includes('outputTruncated')) return { action: 'stop', reason: 'incomplete' };
    return { action: 'repair', reason: 'outputTruncated', difficult: true, triggers: ['outputTruncated'] };
  }
  if (evidence.compilerErrors?.length && evidence.lastDispatchKind === 'repair') {
    const targeted = policy.retry?.targeted;
    const maxCorrections = Math.min(state.limits.maxCompilerCorrections ?? 0, targeted?.maxCompilerCorrections ?? 0);
    const canCorrect = rem.repairs > 0 && (state.counters.compilerCorrections ?? 0) < maxCorrections && evidence.rejectedSnippet && targeted;
    return canCorrect
      ? { action: 'compiler-correction', reason: 'introducedCompilerError', target: evidence.target }
      : { action: 'stop', reason: 'regression' };
  }
  if (policy.retry?.stopOnRegression && comparison.regressions.length) return { action: 'stop', reason: 'regression' };
  if (policy.retry?.stopOnRepeatedFailure && comparison.repeated) return { action: 'stop', reason: 'repeatedFailure' };
  if (rem.repairs <= 0) return { action: 'diagnose', reason: 'budget' };
  if (!policy.retry?.targeted) return { action: 'diagnose', reason: 'targeted-disabled' };
  if (!failures.length) return { action: 'stop', reason: 'missing-evidence' };
  const triggers = difficultTriggers({ policy, evidence, comparison });
  const canRaise = Boolean(policy.localCoding?.difficultRetry) && rem.raised > 0 && rem.repairs > 0;
  const difficult = triggers.length > 0 && canRaise;
  if (evidence.outputTruncated && !difficult) return { action: 'stop', reason: 'incomplete', difficult: false };
  if (evidence.actionableFailure === false) return { action: 'diagnose', reason: 'ambiguous' };
  return { action: 'repair', reason: difficult ? 'difficultRetry' : 'repair', difficult, triggers, comparison };
}

/** The output cap and effort for a dispatch, applying the local ceiling and difficult-retry slot. */
export function dispatchPolicy(policy, pick, difficult) {
  const lc = policy.localCoding;
  const local = pick.local === true;
  const cap = local && lc ? (difficult && lc.difficultRetry ? lc.difficultRetry.maxOutputTokens : lc.maxOutputTokens) : null;
  const reason = local && lc ? (difficult && lc.difficultRetry ? 'difficultRetry' : 'base') : null;
  if (local && lc) {
    if (pick.effort === 'providerDefault') return { ok: false, reason: 'local role has no explicit effort' };
    if (EFFORT_RANK[pick.effort] > EFFORT_RANK[lc.maxEffort]) return { ok: false, reason: 'effort above ceiling' };
  }
  return { ok: true, effort: pick.effort, effectiveEffort: pick.effectiveEffort, cap, reason, ceiling: local && lc ? lc.maxEffort : null };
}
