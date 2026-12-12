import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { validateArgs } from '../install-cli.mjs';
import { providerModels, buildStage, readModels, resolve as pick, validate } from '../payload/workflow/tools/models.mjs';
import { readCounts, efficiency } from '../payload/workflow/tools/lib/efficiency.mjs';
import { readLevels } from '../payload/workflow/tools/lib/levels.mjs';

test('reject invalid flags before install', () => {
  for (const flags of [['--dryrun'], ['--repo', '--update'], ['--lang'], ['--check', '--uninstall'], ['--rollback', '--update']]) assert.throws(() => validateArgs(['.', ...flags]));
});

test('effort and actual size select the build stage, fallback respects independence', () => {
  assert.deepEqual([...providerModels(() => ({status:0, stdout:'vendor/one\nother/two'}))], ['vendor/one','other/two']);
  assert.throws(() => providerModels(() => ({status:1})));
  const levels = readLevels('{"phase":"prototype"}');
  const small = { lines: 4, files: 1 };
  assert.equal(buildStage(levels, small, 'small'), undefined);
  assert.equal(buildStage(levels, small, 'large'), 'complexBuild');
  assert.equal(buildStage(levels, { lines: 801, files: 3 }), 'complexBuild');
  const c = readModels('starter');
  c.models.primary.fallbacks = ['deep', 'secondary'];
  c.models.primary.opencode = 'vendor/same';
  c.models.secondary.opencode = 'vendor/same';
  assert.throws(() => pick(c, 'review', 'independentReview', 'primary'), /must differ/);
  c.models.secondary.opencode = 'vendor/second';
  assert.equal(pick(c, 'review', 'independentReview', 'vendor/same').role, 'secondary');
  c.models.primary.available = false;
  validate(c);
  assert.equal(pick(c, 'build', 'complexBuild', undefined, new Set([c.models.secondary.model])).role, 'secondary');
  assert.throws(() => pick(c, 'review', 'independentReview', 'secondary', new Set([c.models.secondary.model])), /No available/);
  c.models.primary.fallbacks = ['bogus'];
  assert.throws(() => validate(c));
});

test('read counts deduplicate tool IDs and distinguish chats and ranges', () => {
  const reads = readCounts();
  for (const [id, chat, offset] of [[1,'a',1],[1,'a',1],[2,'a',1],[3,'b',1],[4,'a',2]]) {
    reads.add({type:'assistant',message:{content:[{type:'tool_use',name:'Read',id,input:{file_path:'a.md',offset}}]}}, chat);
  }
  assert.equal(reads.repeats.get('a.md'), 1);
  const a = { id:'one',skill:'work',input:2,cacheRead:3,cacheWrite:1,output:4 };
  const out = efficiency([a,a], new Date(0), reads.repeats, [{at:'2026-01-01',topic:'export',tokens:100,measure:'chats'}]).join('\n');
  assert.match(out,/work  2 \+ 1 \+ 3 over 1/);
  assert.match(out,/Mean 100/);
});

function project(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'kit-improve-'));
  t.after(() => rmSync(cwd, { recursive:true, force:true, maxRetries:5 }));
  execFileSync('git',['init','-q'],{cwd});
  function run(status, ...args) {
    const r = spawnSync(process.execPath, args, {cwd,encoding:'utf8'});
    assert.equal(r.status, status, r.stderr + r.stdout.slice(-1200));
    return r.stdout + r.stderr;
  }
  return { cwd, run, install:(status,...args) => run(status,resolve('install.mjs'),cwd,...args) };
}

test('preview respects ignored settings, failed update reports errors and rollback protects edits', t => {
  const { cwd, run, install } = project(t);
  const file = f => join(cwd,f);
  writeFileSync(file('.gitignore'),'workflow/config/models.json\n');
  install(0,'--repo','o/app','--lean');
  assert.match(run(0,'workflow/tools/doctor.mjs'), /Model routes/);
  assert.match(run(0,'workflow/tools/models.mjs','build','effort=large'), /complexBuild/);
  assert.match(run(0,'workflow/tools/sessioncost.mjs','--efficiency'), /Tokens per shipped/);
  const models = file('workflow/config/models.json');
  const original = readFileSync(models);
  writeFileSync(models, '{}');
  assert.match(install(1,'--dry-run'), /Harness failed/);
  assert.equal(readFileSync(models,'utf8'),'{}');
  writeFileSync(models, original);
  const tool = file('workflow/tools/doctor.mjs');
  writeFileSync(tool,'old');
  mkdirSync(file('docs/flow'),{recursive:true});
  writeFileSync(file('docs/flow/build-requests.mjs'),'process.exit(2)');
  assert.match(install(1,'--update','--take','workflow/tools/doctor.mjs','--backup'), /Request pages failed/);
  const changed = readFileSync(tool);
  assert.notEqual(changed.toString(),'old');
  writeFileSync(tool,'edited');
  assert.match(install(1,'--rollback'),/Changed since install/);
  writeFileSync(tool,changed);
  writeFileSync(file('other.txt'),'keep');
  install(0,'--rollback','--dry-run');
  assert.deepEqual(readFileSync(tool),changed);
  install(0,'--rollback');
  assert.equal(readFileSync(tool,'utf8'),'old');
  assert.equal(readFileSync(file('other.txt'),'utf8'),'keep');
});

test('minimal profile can diagnose and roll back a first install', t => {
  const { cwd, run, install } = project(t);
  const out = install(0,'--repo','o/app','--profile','minimal','--backup');
  assert.doesNotMatch(out,/type \/setup/);
  assert.match(run(0,'workflow/tools/doctor.mjs'),/minimal/);
  install(0,'--rollback');
  assert.equal(existsSync(join(cwd,'workflow/record')),false);
});
