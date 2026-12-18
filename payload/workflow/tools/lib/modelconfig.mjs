// Model routing configuration: schemas, strict validation, profile overlays and operating policies. Pure (no I/O).
import { createHash } from 'node:crypto';

export const FILE = 'workflow/config/models.json';
export const EFFORT_RANK = { minimal: 0, low: 1, medium: 2, high: 3, xhigh: 4, max: 5 };
export const EFFORTS = [...Object.keys(EFFORT_RANK), 'providerDefault'];
export const TRIGGERS = ['outputTruncated', 'reasoningLimitWithFailure', 'progressWithFailures'];
export const STAGES = {
  complexBuild: 'build',
  repair: 'build',
  escalation: 'debug',
  designBoard: 'ui',
  browserIteration: 'ui',
  independentReview: 'review',
};
export const ROOT_KEYS = ['models', 'assignments', 'overrides', '$comment', 'defaultProfile', 'profiles', 'retry', 'localCoding'];
export const ROLE_KEYS = ['model', 'effort', 'agent', 'pi', 'opencode', 'codex', 'available', 'fallbacks', 'local', 'timeoutSeconds', 'contextTokens', 'variants'];
export const PROFILE_KEYS = ['assignments', 'overrides', 'retry', 'localCoding'];
const RETRY_KEYS = ['enabled', 'maxRetries', 'maxMinutes', 'stopOnRepeatedFailure', 'stopOnRegression', 'targeted', 'maxContinuations'];
const TARGETED_KEYS = ['enabled', 'allowGeneratedTestRepair', 'maxFiles', 'maxFeedbackChars', 'maxCompilerCorrections'];
const LOCAL_KEYS = ['decomposition', 'maxEffort', 'maxOutputTokens', 'difficultRetry'];
const DIFFICULT_KEYS = ['maxOutputTokens', 'maxUses', 'on'];
const UNSAFE = new Set(['__proto__', 'prototype', 'constructor']);
const id = /^[a-zA-Z0-9][a-zA-Z0-9._/-]*$/;
const variantId = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/;

export const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
export function requireValid(ok, message) {
  if (!ok) throw new Error(message);
}
const positiveInt = (v) => Number.isSafeInteger(v) && v > 0;
const nonNegInt = (v) => Number.isSafeInteger(v) && v >= 0;

/** Rejects prototype-polluting keys anywhere in a parsed JSON value. */
export function checkSafeKeys(value, path = '') {
  if (Array.isArray(value)) { value.forEach((v, i) => checkSafeKeys(v, `${path}[${i}]`)); return value; }
  if (!isObject(value)) return value;
  for (const key of Object.keys(value)) {
    requireValid(!UNSAFE.has(key), `Unsafe key ${path ? path + '.' : ''}${key}`);
    checkSafeKeys(value[key], path ? `${path}.${key}` : key);
  }
  return value;
}

/** Plain-object merge: objects merge key by key; arrays and scalars replace; explicit false and zero stay. */
export function mergePlain(base, overlay) {
  if (!isObject(base) || !isObject(overlay)) return overlay === undefined ? clone(base) : clone(overlay);
  const out = clone(base);
  for (const [key, value] of Object.entries(overlay)) {
    requireValid(!UNSAFE.has(key), 'Unsafe key ' + key);
    out[key] = isObject(value) && isObject(out[key]) ? mergePlain(out[key], value) : clone(value);
  }
  return out;
}
export function clone(value) {
  if (Array.isArray(value)) return value.map(clone);
  if (isObject(value)) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, clone(v)]));
  return value;
}

function checkKeys(obj, allowed, what) {
  for (const key of Object.keys(obj)) requireValid(allowed.includes(key) && !UNSAFE.has(key), `Unknown ${what} ${key}`);
}
function checkModelEntry(models, role, entry) {
  requireValid(id.test(role) && role !== 'opposite' && isObject(entry), 'Invalid model for ' + role);
  requireValid(typeof entry.model === 'string' && id.test(entry.model), 'Invalid model for ' + role);
  requireValid(EFFORTS.includes(entry.effort), 'Invalid effort for ' + role);
  checkKeys(entry, ROLE_KEYS, 'model setting');
  if ('agent' in entry) requireValid(typeof entry.agent === 'string' && id.test(entry.agent), 'Invalid agent for ' + role);
  if ('pi' in entry) requireValid(typeof entry.pi === 'string' && /^[a-zA-Z0-9._-]+\/[a-zA-Z0-9][a-zA-Z0-9._/-]*$/.test(entry.pi) && id.test(entry.pi), 'Expected Pi provider/model for ' + role);
  if (entry.pi && entry.opencode) requireValid(['pi', 'opencode'].includes(entry.agent), 'Choose agent pi or opencode for ' + role);
  if (entry.agent === 'pi') requireValid(!!entry.pi, 'Missing Pi binding for ' + role);
  if ('opencode' in entry) requireValid(typeof entry.opencode === 'string' && id.test(entry.opencode) && entry.opencode.includes('/'), 'Expected provider/model for ' + role);
  if ('available' in entry) requireValid(typeof entry.available === 'boolean', 'Expected a boolean for available');
  if ('local' in entry) requireValid(typeof entry.local === 'boolean', 'Expected a boolean for local');
  if ('codex' in entry) requireValid(typeof entry.codex === 'boolean', 'Expected a boolean for codex');
  if ('timeoutSeconds' in entry) requireValid(positiveInt(entry.timeoutSeconds), `Expected a positive integer timeoutSeconds for ${role}`);
  if ('contextTokens' in entry) requireValid(positiveInt(entry.contextTokens), `Expected a positive integer contextTokens for ${role}`);
  if ('fallbacks' in entry) {
    requireValid(Array.isArray(entry.fallbacks) && entry.fallbacks.every((r) => typeof r === 'string' && r !== role && Object.hasOwn(models, r)), 'Invalid fallbacks for ' + role);
    requireValid(new Set(entry.fallbacks).size === entry.fallbacks.length, `Duplicate fallback for ${role}`);
  }
  if ('variants' in entry) {
    requireValid(isObject(entry.variants), `Expected variants object for ${role}`);
    for (const [effort, variant] of Object.entries(entry.variants)) {
      requireValid(Object.hasOwn(EFFORT_RANK, effort), `Invalid variant for ${role}.${effort}`);
      if (typeof variant === 'string') requireValid(variantId.test(variant), `Invalid variant for ${role}.${effort}`);
      else {
        requireValid(isObject(variant), `Expected a variant ID or { base, raised } for ${role}.${effort}`);
        checkKeys(variant, ['base', 'raised'], `variant setting at models.${role}.variants.${effort}`);
        requireValid(Object.values(variant).some((v) => typeof v === 'string' && variantId.test(v)), `Expected a variant ID or { base, raised } for ${role}.${effort}`);
        for (const v of Object.values(variant)) requireValid(typeof v === 'string' && variantId.test(v), `Invalid variant for ${role}.${effort}`);
      }
    }
  }
}
function checkModels(models) {
  requireValid(isObject(models) && Object.keys(models).length > 0, 'Expected a non-empty models object');
  for (const [role, entry] of Object.entries(models)) checkModelEntry(models, role, entry);
  // no role may reach itself through ordered fallbacks
  const visiting = new Set(), done = new Set();
  const visit = (role, trail) => {
    if (done.has(role)) return;
    requireValid(!visiting.has(role), `Fallback cycle: ${[...trail, role].join(' -> ')}`);
    visiting.add(role);
    for (const next of models[role].fallbacks ?? []) visit(next, [...trail, role]);
    visiting.delete(role);
    done.add(role);
  };
  for (const role of Object.keys(models)) visit(role, []);
}

function checkRetryBlock(block, path) {
  requireValid(isObject(block), `Expected a retry object at ${path}`);
  checkKeys(block, RETRY_KEYS, `retry setting at ${path}`);
  if ('enabled' in block) requireValid(typeof block.enabled === 'boolean', `Expected a boolean at ${path}.enabled`);
  if ('maxRetries' in block) requireValid(Number.isSafeInteger(block.maxRetries) && block.maxRetries >= 0 && block.maxRetries <= 3, `Expected maxRetries 0-3 at ${path}.maxRetries`);
  if ('maxMinutes' in block) requireValid(typeof block.maxMinutes === 'number' && Number.isFinite(block.maxMinutes) && block.maxMinutes >= 1 && block.maxMinutes <= 30, `Expected maxMinutes 1-30 at ${path}.maxMinutes`);
  if ('maxContinuations' in block) requireValid(nonNegInt(block.maxContinuations), `Expected a nonnegative integer at ${path}.maxContinuations`);
  for (const key of ['stopOnRepeatedFailure', 'stopOnRegression']) if (key in block) requireValid(typeof block[key] === 'boolean', `Expected a boolean at ${path}.${key}`);
  if ('targeted' in block) {
    requireValid(isObject(block.targeted), `Expected a targeted object at ${path}.targeted`);
    checkKeys(block.targeted, TARGETED_KEYS, `targeted setting at ${path}.targeted`);
    for (const key of ['enabled', 'allowGeneratedTestRepair']) if (key in block.targeted) requireValid(typeof block.targeted[key] === 'boolean', `Expected a boolean at ${path}.targeted.${key}`);
    for (const key of ['maxFiles', 'maxFeedbackChars']) if (key in block.targeted) requireValid(positiveInt(block.targeted[key]), `Expected a positive integer at ${path}.targeted.${key}`);
    if ('maxCompilerCorrections' in block.targeted) requireValid(nonNegInt(block.targeted.maxCompilerCorrections), `Expected a nonnegative integer at ${path}.targeted.maxCompilerCorrections`);
  }
}
function checkLocalBlock(block, path, partial = false) {
  requireValid(isObject(block), `Expected a localCoding object at ${path}`);
  if ('decomposition' in block) {
    const d = block.decomposition;
    requireValid(isObject(d), 'Expected a decomposition object');
    checkKeys(d, ['enabled', 'filesPerTask', 'maxTasks', 'maxPromptChars'], 'decomposition');
    if ('enabled' in d) requireValid(typeof d.enabled === 'boolean', 'Expected decomposition.enabled boolean');
    for (const k of ['filesPerTask', 'maxTasks', 'maxPromptChars']) {
      if (k in d) requireValid(positiveInt(d[k]), 'Expected positive decomposition.' + k);
    }
    if ('maxTasks' in d) requireValid(d.maxTasks <= 64, 'decomposition.maxTasks cannot exceed 64');
  }
  checkKeys(block, LOCAL_KEYS, `localCoding setting at ${path}`);
  if ('maxEffort' in block) requireValid(Object.hasOwn(EFFORT_RANK, block.maxEffort), `Expected a recognized effort ceiling at ${path}.maxEffort`);
  if (!partial) requireValid(Object.hasOwn(EFFORT_RANK, block.maxEffort), `Expected a recognized effort ceiling at ${path}.maxEffort`);
  if ('maxOutputTokens' in block) requireValid(positiveInt(block.maxOutputTokens), `Expected a positive integer at ${path}.maxOutputTokens`);
  if (!partial) requireValid(positiveInt(block.maxOutputTokens), `Expected a positive integer at ${path}.maxOutputTokens`);
  if ('difficultRetry' in block) {
    const d = block.difficultRetry;
    requireValid(isObject(d), `Expected a difficultRetry object at ${path}.difficultRetry`);
    checkKeys(d, DIFFICULT_KEYS, `difficultRetry setting at ${path}.difficultRetry`);
    if ('maxOutputTokens' in d) requireValid(positiveInt(d.maxOutputTokens), `Expected a positive integer at ${path}.difficultRetry.maxOutputTokens`);
    if ('maxUses' in d) requireValid(positiveInt(d.maxUses), `Expected a positive integer at ${path}.difficultRetry.maxUses`);
    if ('on' in d) requireValid(Array.isArray(d.on) && d.on.length > 0 && d.on.every((x) => typeof x === 'string' && TRIGGERS.includes(x)) && new Set(d.on).size === d.on.length, `Invalid triggers at ${path}.difficultRetry.on`);
    if (!partial) {
      requireValid(positiveInt(d.maxOutputTokens), `Expected a positive integer at ${path}.difficultRetry.maxOutputTokens`);
      requireValid(positiveInt(d.maxUses), `Expected a positive integer at ${path}.difficultRetry.maxUses`);
      requireValid(Array.isArray(d.on), `Invalid triggers at ${path}.difficultRetry.on`);
    }
  }
}

function checkRoleRefs(models, assignments, overrides) {
  function checkRole(key, role, task, where) {
    const opposite = role === 'opposite' && task === 'review';
    requireValid(id.test(key) && typeof role === 'string' && (opposite || (!UNSAFE.has(role) && Object.hasOwn(models, role))), `Invalid ${where} ${key} -> ${role}`);
  }
  for (const [task, role] of Object.entries(assignments)) checkRole(task, role, task, 'assignment');
  for (const [stage, role] of Object.entries(overrides)) {
    requireValid(Object.hasOwn(STAGES, stage), 'Unknown override ' + stage);
    requireValid(Object.hasOwn(assignments, STAGES[stage]), 'Missing assignment for ' + stage);
    checkRole(stage, role, STAGES[stage], 'override');
  }
  requireValid(Object.hasOwn(assignments, 'build'), 'Missing build assignment');
  if ([assignments.review, overrides.independentReview].includes('opposite')) {
    requireValid(models.primary && models.secondary && models.primary.model !== models.secondary.model, 'Opposite reviews require distinct primary and secondary models');
  }
}

function checkEffectivePolicy(models, retry, localCoding, where) {
  const prefix = where ? where + ': ' : '';
  if (retry !== undefined) {
    checkRetryBlock(retry, `${where ? where + '.' : ''}retry`);
    if (retry.enabled === true) {
      requireValid(Number.isSafeInteger(retry.maxRetries) && retry.maxRetries >= 0 && retry.maxRetries <= 3, `${prefix}retry.enabled needs maxRetries 0-3`);
      requireValid(typeof retry.maxMinutes === 'number' && retry.maxMinutes >= 1 && retry.maxMinutes <= 30, `${prefix}retry.enabled needs maxMinutes 1-30`);
    }
    if (retry.targeted && retry.targeted.enabled !== false) {
      requireValid(typeof retry.targeted.enabled === 'boolean', `${prefix}Expected retry.targeted.enabled boolean`);
      requireValid(positiveInt(retry.targeted.maxFiles ?? 1), `${prefix}Expected positive retry.targeted.maxFiles`);
      requireValid(positiveInt(retry.targeted.maxFeedbackChars ?? 4000), `${prefix}Expected positive retry.targeted.maxFeedbackChars`);
    }
  }
  if (localCoding !== undefined) {
    checkLocalBlock(localCoding, `${where ? where + '.' : ''}localCoding`);
    const d = localCoding.difficultRetry;
    if (d) requireValid(d.maxOutputTokens > localCoding.maxOutputTokens, `${prefix}localCoding.difficultRetry.maxOutputTokens must be larger than maxOutputTokens`);
    for (const [role, entry] of Object.entries(models)) {
      if (entry.local !== true) continue;
      requireValid(entry.effort !== 'providerDefault', `${prefix}local role ${role} needs an explicit effort within the ceiling`);
      requireValid(EFFORT_RANK[entry.effort] <= EFFORT_RANK[localCoding.maxEffort], `${prefix}local role ${role} effort ${entry.effort} is above localCoding.maxEffort ${localCoding.maxEffort}`);
      for (const effort of Object.keys(entry.variants ?? {})) requireValid(EFFORT_RANK[effort] <= EFFORT_RANK[localCoding.maxEffort], `${prefix}local role ${role} variant ${effort} is above localCoding.maxEffort ${localCoding.maxEffort}`);
    }
  }
}

function validateEffective(models, assignments, overrides, retry, localCoding, where) {
  checkModels(models);
  requireValid(isObject(assignments) && Object.keys(assignments).length > 0, `${where ? where + ': ' : ''}Expected assignments object`);
  requireValid(isObject(overrides), `${where ? where + ': ' : ''}Expected overrides object`);
  checkRoleRefs(models, assignments, overrides);
  checkEffectivePolicy(models, retry, localCoding, where);
}

function checkRawMaps(assignments, overrides, where) {
  requireValid(isObject(assignments) && isObject(overrides), `${where}Expected assignments and overrides objects`);
  for (const [task, role] of Object.entries(assignments)) requireValid(id.test(task) && typeof role === 'string', `Invalid assignment ${task} -> ${role}`);
  for (const [stage, role] of Object.entries(overrides)) requireValid(id.test(stage) && Object.hasOwn(STAGES, stage) && typeof role === 'string', `Invalid override ${stage} -> ${role}`);
}
function checkProfileEntries(profiles) {
  requireValid(isObject(profiles), 'Expected profiles object');
  for (const [name, profile] of Object.entries(profiles)) {
    requireValid(id.test(name) && isObject(profile), 'Invalid profile ' + name);
    checkKeys(profile, PROFILE_KEYS, `profile setting at profiles.${name}`);
    if ('assignments' in profile) checkRawMaps(profile.assignments, {}, `profiles.${name}: `);
    if ('overrides' in profile) checkRawMaps({}, profile.overrides, `profiles.${name}: `);
    if ('retry' in profile) checkRetryBlock(profile.retry, `profiles.${name}.retry`);
    if ('localCoding' in profile) checkLocalBlock(profile.localCoding, `profiles.${name}.localCoding`, true);
  }
}

/** Validates a full models.json value; legacy files keep their original semantics, profiled files validate every effective profile. */
export function validate(config) {
  requireValid(isObject(config), 'Expected a JSON object');
  checkSafeKeys(config);
  checkKeys(config, ROOT_KEYS, 'setting');
  const { models } = config;
  requireValid(isObject(models), 'Expected models, assignments and optional overrides');
  checkModels(models);
  const hasProfiles = config.profiles !== undefined;
  if ('retry' in config) checkRetryBlock(config.retry, 'retry');
  if ('localCoding' in config) checkLocalBlock(config.localCoding, 'localCoding');
  if (!hasProfiles) {
    requireValid(config.defaultProfile === undefined, 'defaultProfile requires profiles');
    const assignments = config.assignments, overrides = config.overrides ?? {};
    requireValid(isObject(assignments), 'Expected models, assignments and optional overrides');
    validateEffective(models, assignments, overrides, config.retry, config.localCoding, '');
    return config;
  }
  requireValid(typeof config.defaultProfile === 'string' && id.test(config.defaultProfile), 'Expected defaultProfile naming a profile');
  checkProfileEntries(config.profiles);
  requireValid(Object.hasOwn(config.profiles, config.defaultProfile), 'Unknown defaultProfile ' + config.defaultProfile);
  requireValid(Object.keys(config.profiles).length > 0, 'Expected at least one profile');
  const assignments = config.assignments ?? {}, overrides = config.overrides ?? {};
  checkRawMaps(assignments, overrides, '');
  for (const name of Object.keys(config.profiles)) {
    const eff = effectiveConfig(config, name);
    validateEffective(eff.models, eff.assignments, eff.overrides, eff.retry, eff.localCoding, `profile ${name}`);
  }
  return config;
}

/** Chooses the effective profile name: explicit flag, project default, or legacy (undefined). */
export function chooseProfile(config, explicit) {
  const profiles = config?.profiles;
  if (explicit !== undefined && explicit !== null && explicit !== '') {
    requireValid(isObject(profiles) && Object.hasOwn(profiles, explicit), 'Unknown profile ' + explicit);
    return { name: explicit, source: 'flag' };
  }
  if (isObject(profiles)) {
    requireValid(typeof config.defaultProfile === 'string' && Object.hasOwn(profiles, config.defaultProfile), 'Unknown defaultProfile ' + config?.defaultProfile);
    return { name: config.defaultProfile, source: 'default' };
  }
  return { name: undefined, source: 'legacy' };
}

/** The effective routing object for one profile (or the legacy base). Never mutates the source config. */
export function effectiveConfig(config, profile) {
  const base = {
    models: clone(config.models),
    assignments: clone(config.assignments ?? {}),
    overrides: clone(config.overrides ?? {}),
  };
  if ('retry' in config) base.retry = clone(config.retry);
  if ('localCoding' in config) base.localCoding = clone(config.localCoding);
  if (profile === undefined || profile === null) {
    const chosen = chooseProfile(config);
    profile = chosen.name;
  }
  if (profile === undefined) return base;
  requireValid(isObject(config.profiles) && Object.hasOwn(config.profiles, profile), 'Unknown profile ' + profile);
  const overlay = config.profiles[profile];
  const out = { ...base };
  for (const key of PROFILE_KEYS) if (key in overlay) out[key] = mergePlain(base[key] ?? {}, overlay[key]);
  return out;
}

/** Stable digest of the effective routing and policy (no secrets in the object). */
export function stableStringify(value) {
  if (Array.isArray(value)) return '[' + value.map(stableStringify).join(',') + ']';
  if (isObject(value)) return '{' + Object.keys(value).sort().map((k) => JSON.stringify(k) + ':' + stableStringify(value[k])).join(',') + '}';
  return JSON.stringify(value);
}
export function configDigest(effective) {
  const { models, assignments, overrides, retry, localCoding } = effective;
  return createHash('sha256').update(stableStringify({ models, assignments, overrides, retry: retry ?? null, localCoding: localCoding ?? null })).digest('hex');
}

/** Normalized retry policy from an effective routing object; null when retry is missing or disabled. */
export function retryPolicy(effective) {
  const r = effective.retry;
  if (!r || r.enabled !== true) return null;
  const targeted = r.targeted && r.targeted.enabled !== false
    ? {
        enabled: true,
        allowGeneratedTestRepair: r.targeted.allowGeneratedTestRepair === true,
        maxFiles: r.targeted.maxFiles ?? 1,
        maxFeedbackChars: r.targeted.maxFeedbackChars ?? 4000,
        maxCompilerCorrections: r.targeted.maxCompilerCorrections ?? 0,
      }
    : null;
  return {
    enabled: true,
    maxRetries: r.maxRetries,
    maxMinutes: r.maxMinutes,
    stopOnRepeatedFailure: r.stopOnRepeatedFailure !== false,
    stopOnRegression: r.stopOnRegression !== false,
    targeted,
    maxContinuations: r.maxContinuations ?? 0,
  };
}

/** Normalized local coding policy from an effective routing object; null when localCoding is absent. */
export function localCodingPolicy(effective) {
  const l = effective.localCoding;
  if (!l) return null;
  const d = l.difficultRetry;
  return {
    ...(l.decomposition ? { decomposition: { enabled: false, filesPerTask: 1, maxTasks: 16, maxPromptChars: 12000, ...l.decomposition } } : {}),
    maxEffort: l.maxEffort,
    maxOutputTokens: l.maxOutputTokens,
    difficultRetry: d ? { maxOutputTokens: d.maxOutputTokens, maxUses: d.maxUses, on: [...d.on] } : null,
  };
}

/** Resolves a profile once: { name, source, effective, digest, retry, localCoding }. */
export function resolveProfile(config, explicitProfile) {
  const chosen = chooseProfile(config, explicitProfile);
  const eff = effectiveConfig(config, chosen.name);
  return { name: chosen.name, source: chosen.source, effective: eff, digest: configDigest(eff), retry: retryPolicy(eff), localCoding: localCodingPolicy(eff) };
}
