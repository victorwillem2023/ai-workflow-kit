// Resolve workflow roles without launching a provider or changing an active chat.
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { readLevels, PRESETS, needs } from './lib/levels.mjs';
import { changeSize, over } from './lib/reviewdue.mjs';
import { parseNumstat } from './lib/shipped.mjs';
import { readConfig } from './lib/config.mjs';
import { sensitiveFiles } from './lib/signoff.mjs';
import { matchesAny } from './lib/glob.mjs';
import { join } from 'node:path';

const file = 'workflow/config/models.json';
const stages = { complexBuild: 'build', designBoard: 'ui', browserIteration: 'ui', independentReview: 'review' };
const object = value => value && typeof value === 'object' && !Array.isArray(value);
const id = /^[a-zA-Z0-9][a-zA-Z0-9._/-]*$/;
function requireValid(ok, message) {
  if (!ok) throw new Error(message);
}

export function validate(config) {
  requireValid(object(config), 'Expected a JSON object');
  const { models, assignments, overrides = {} } = config;
  requireValid(object(models) && object(assignments) && object(overrides), 'Expected models, assignments and optional overrides');
  for (const key of Object.keys(config)) requireValid(['models', 'assignments', 'overrides', '$comment'].includes(key), 'Unknown setting ' + key);
  for (const [role, entry] of Object.entries(models)) {
    requireValid(id.test(role) && role !== 'opposite' && object(entry) && typeof entry.model === 'string' && id.test(entry.model), 'Invalid model for ' + role);
    requireValid(['minimal', 'low', 'medium', 'high', 'xhigh', 'max'].includes(entry.effort), 'Invalid effort for ' + role);
    for (const key of Object.keys(entry)) requireValid(['model', 'effort', 'agent', 'opencode', 'codex', 'available', 'fallbacks'].includes(key), 'Unknown model setting ' + key);
    if ('agent' in entry) requireValid(typeof entry.agent === 'string' && id.test(entry.agent), 'Invalid agent for ' + role);
    if ('opencode' in entry) requireValid(typeof entry.opencode === 'string' && id.test(entry.opencode) && entry.opencode.includes('/'), 'Expected provider/model for ' + role);
    if ('available' in entry) requireValid(typeof entry.available === 'boolean', 'Expected a boolean for available');
    if ('fallbacks' in entry) requireValid(Array.isArray(entry.fallbacks) && entry.fallbacks.every(r => typeof r === 'string' && r !== role && Object.hasOwn(models, r)), 'Invalid fallbacks for ' + role);
    if ('codex' in entry) requireValid(typeof entry.codex === 'boolean', 'Expected a boolean for codex');
  }
  for (const key of Object.keys(overrides)) {
    requireValid(Object.hasOwn(stages, key), 'Unknown override ' + key);
    requireValid(Object.hasOwn(assignments, stages[key]), 'Missing assignment for ' + key);
  }
  function checkRole(key, role, task) {
    const opposite = role === 'opposite' && task === 'review';
    requireValid(id.test(key) && typeof role === 'string' && (opposite || Object.hasOwn(models, role)), 'Invalid assignment ' + key + ' -> ' + role);
  }
  for (const [task, role] of Object.entries(assignments)) checkRole(task, role, task);
  for (const [stage, role] of Object.entries(overrides)) checkRole(stage, role, stages[stage]);
  requireValid(Object.hasOwn(assignments, 'build'), 'Missing build assignment');
  if ([assignments.review, overrides.independentReview].includes('opposite')) {
    requireValid(models.primary && models.secondary && models.primary.model !== models.secondary.model, 'Opposite reviews require distinct primary and secondary models');
  }
  return config;
}

export function readModels(root = '.') {
  const path = join(root, file);
  if (!existsSync(path)) return null;
  try { return validate(JSON.parse(readFileSync(path, 'utf8'))); }
  catch (error) { throw new Error(file + ' - ' + error.message); }
}

/** Tool-agnostic agent runtime for a model entry: explicit `agent`, else `codex`, else inferred from model name. */
export function agentOf(entry) {
  if (!entry) return undefined;
  if (entry.agent) return entry.agent;
  if (entry.codex) return 'codex';
  const m = String(entry.model ?? '').toLowerCase();
  if (/^(gpt-|o[134]($|-))/.test(m)) return 'codex';
  if (m.startsWith('gemini-')) return 'antigravity';
  if (m.startsWith('claude-')) return 'claude';
  return undefined;
}

export function resolve(config, task, stage, builder, available) {
  const { models, assignments, overrides = {} } = config;
  requireValid(Object.hasOwn(assignments, task), 'Unknown task ' + task);
  if (stage) requireValid(stages[stage] === task && Object.hasOwn(overrides, stage), 'Invalid stage for ' + task + ' - ' + stage);
  let role = stage ? overrides[stage] : assignments[task];
  let reason = stage || 'default';
  if (builder) requireValid(task === 'review', 'Only reviews take a builder');
  if (stage === 'independentReview') requireValid(builder, 'Independent review requires builder=<actual model or role>');
  let exclude, provider;
  if (builder || role === 'opposite') {
    const source = builder || assignments.build;
    const actual = Object.hasOwn(models, source) ? models[source] : Object.values(models).find(m => m.model === source || m.opencode === source);
    requireValid(actual, 'Unknown builder ' + source);
    const model = actual.model;
    if (role === 'opposite') {
      role = model === models.primary.model ? 'secondary' : 'primary';
      reason = 'opposite ' + (builder ? '' : 'assumed ') + 'builder ' + model;
    }
    if (stage === 'independentReview' || reason.startsWith('opposite')) {
      exclude = model;
      provider = actual.opencode;
    }
  }
  const preferred = role;
  const candidates = [role, ...(models[role].fallbacks ?? [])];
  role = candidates.find(r => {
    const m = models[r];
    return m.model !== exclude && (!provider || provider !== m.opencode) && m.available !== false && (!available || available.has(m.model) || available.has(m.opencode));
  });
  requireValid(role, exclude ? 'Independent reviewer must differ from builder ' + exclude + '. No available alternative.' : 'No available model for ' + preferred);
  if (role !== preferred) reason += ', fallback from ' + preferred;
  return { role, ...models[role], agent: agentOf(models[role]), reason };
}

export function buildStage(levels, size, effort, { attempts = 0, sensitive = [] } = {}) {
  if (attempts >= 2 || sensitive.length) return 'complexBuild';
  const at = levels.reviewAtSet ? levels.reviewAt : levels.reviewAt ?? PRESETS.prototype.reviewAt;
  return over(size, at) || (effort && needs(levels.process.spec, effort)) ? 'complexBuild' : undefined;
}

function autoStage(effort, attempts) {
  const levels = readLevels(readFileSync('workflow/levels.json', 'utf8'));
  const git = (...args) => spawnSync('git', args, { encoding: 'utf8' });
  const head = git('rev-parse', '--verify', 'HEAD').status === 0;
  const diff = git('diff', '--numstat', ...(head ? ['HEAD'] : ['--cached']));
  requireValid(diff.status === 0, diff.stderr || 'Cannot measure build size');
  const paths = readConfig().sensitive?.paths ?? [];
  let sensitive = [];
  if (paths.length) {
    const changed = git('diff', '--name-only', '--no-renames', '-z', ...(head ? ['HEAD'] : ['--cached']));
    const added = git('ls-files', '--others', '--exclude-standard', '-z');
    requireValid(changed.status === 0 && added.status === 0, 'Cannot check sensitive paths');
    sensitive = sensitiveFiles((changed.stdout + added.stdout).split('\0').filter(Boolean), paths, matchesAny);
  }
  const stage = buildStage(levels, changeSize(parseNumstat(diff.stdout)), effort, { attempts, sensitive });
  if (sensitive.length) console.log('Complex build recommended for changes under sensitive paths.');
  else if (attempts >= 2) console.log('Complex build recommended after ' + attempts + ' failed attempts.');
  return stage;
}

export function providerModels(run = spawnSync) {
  const win = process.platform === 'win32';
  const result = run(win ? 'cmd.exe' : 'opencode', win ? ['/d', '/c', 'opencode models'] : ['models'], { encoding: 'utf8', timeout: 15000 });
  requireValid(result.status === 0, 'Cannot list OpenCode models. Run opencode models or supply available=<ids>.');
  const ids = result.stdout.split(/\s+/).filter(name => id.test(name) && name.includes('/'));
  requireValid(ids.length, 'OpenCode returned no provider/model IDs');
  return new Set(ids);
}

function main(args) {
  const config = readModels();
  requireValid(config, 'Missing ' + file);
  const [name, ...options] = args;
  const task = name?.replace(/^\//, '');
  let stage, builder, available, effort, attempts;
  for (const option of options) {
    if (option.startsWith('builder=') && !builder && option.length > 8) builder = option.slice(8);
    else if (!available && option === '--opencode') available = providerModels();
    else if (!available && /^available=[^,]+(,[^,]+)*$/.test(option)) available = new Set(option.slice(10).split(','));
    else if (task === 'build' && !effort && /^effort=(small|medium|large)$/.test(option)) effort = option.slice(7);
    else if (task === 'build' && attempts === undefined && /^attempts=\d{1,4}$/.test(option)) attempts = Number(option.slice(9));
    else if (!stage && Object.hasOwn(stages, option)) stage = option;
    else throw new Error('Unknown option ' + option);
  }
  if (task === 'build' && !stage && config.overrides?.complexBuild) stage = autoStage(effort, attempts);
  function show(key, mode) {
    if (!task && mode === 'independentReview') {
      console.log('/review independentReview builder=<actual model or role> (' + config.overrides[mode] + ')');
      return;
    }
    const pick = resolve(config, key, mode, builder, available);
    console.log('/' + key, available?.has(pick.opencode) ? pick.opencode : pick.model, pick.effort, '(' + pick.role + ', ' + pick.reason + ')');
  }
  for (const key of task ? [task] : Object.keys(config.assignments)) {
    show(key, stage);
    if (!task) for (const mode of Object.keys(config.overrides ?? {})) if (stages[mode] === key) show(key, mode);
  }
}

if (import.meta.main) {
  try { main(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
