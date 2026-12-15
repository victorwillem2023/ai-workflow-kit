import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { validateArgs } from '../install-cli.mjs';
import { providerModels, buildStage, readModels, resolve as pick, validate } from '../payload/workflow/tools/models.mjs';
import { readCounts, efficiency } from '../payload/workflow/tools/lib/efficiency.mjs';
import { readLevels } from '../payload/workflow/tools/lib/levels.mjs';
import { recordShipPass } from '../payload/workflow/tools/lib/shippass.mjs';
import { readConfig } from '../payload/workflow/tools/lib/config.mjs';
import { scoreSummary } from '../scripts/qualitytest.mjs';
import { commandsFor } from '../payload/workflow/tools/lib/capabilities.mjs';
import { MINIMAL_SCRIPTS } from '../install-choices.mjs';

test('recommended commands match shipped scripts and profile availability', () => {
  const scripts = JSON.parse(readFileSync('starter/package-scripts.json','utf8'));
  for (const c of commandsFor(false)) {
    assert.equal(scripts[c.name], c.command);
    assert.equal(MINIMAL_SCRIPTS.includes(c.name), c.minimal);
    assert.ok(existsSync(join('payload',c.file)));
  }
});

test('quality history compares like runs and handles zero passes', () => {
  const row = { scenario:'x', kit:'1', runs:3, score:0.5, cost:1, passed:2 };
  const report = scoreSummary([row, {...row, kit:'1.5', runs:1, score:0.2}, {...row, agent:'other', passed:0}, {...row, variant:'bare'}, {...row, kit:'2', score:0.75}]);
  assert.equal(report.length,3);
  assert.match(report[0],/change 0.25 since 1.*\$0.50/);
  assert.match(report[1],/other.*cost per pass n\/a/);
  assert.doesNotMatch(report[2],/change/);
});

test('reject invalid flags before install', () => {
  assert.throws(() => validateArgs(['.', '--agent', 'unknown']), /Choose --agent/);
  for (const flags of [['--dryrun'], ['--repo', '--update'], ['--lang'], ['--check', '--uninstall'], ['--rollback', '--update']]) assert.throws(() => validateArgs(['.', ...flags]));
});

test('effort and actual size select the build stage, fallback respects independence', () => {
  assert.deepEqual([...providerModels(() => ({status:0, stdout:'vendor/one\nother/two'}))], ['vendor/one','other/two']);
  assert.throws(() => providerModels(() => ({status:1})));
  const levels = readLevels('{"phase":"prototype"}');
  const small = { lines: 4, files: 1 };
  assert.equal(buildStage(levels, small, 'small'), undefined);
  assert.equal(buildStage(levels, small, 'small', {attempts:1}), undefined);
  assert.equal(buildStage(levels, small, 'small', {attempts:2}), 'complexBuild');
  assert.equal(buildStage(levels, small, 'small', {sensitive:['src/private.ts']}), 'complexBuild');
  assert.equal(buildStage(levels, small, 'large'), 'complexBuild');
  assert.equal(buildStage(levels, { lines: 801, files: 3 }), 'complexBuild');
  const c = validate({
    models: {
      primary: { model: 'gpt-6.3-astra', effort: 'medium', fallbacks: ['deep', 'secondary'], opencode: 'vendor/same' },
      secondary: { model: 'gemini-4-neon', effort: 'medium', opencode: 'vendor/same' },
      deep: { model: 'gpt-6.3-astra', effort: 'high' },
    },
    assignments: { build: 'secondary', review: 'opposite' },
    overrides: { complexBuild: 'primary', independentReview: 'opposite' },
  });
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
  const cwd = (realpathSync.native ?? realpathSync)(mkdtempSync(join(tmpdir(), 'kit-improve-')));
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
  const diagnosis = run(1,'workflow/tools/doctor.mjs');
  assert.match(diagnosis, /Model routes/);
  assert.match(diagnosis, /FIX  Dependencies.*@happy-dom\/global-registrator/);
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
  assert.match(install(0,'--repo','o/app','--profile','minimal','--dry-run'), /File size change: \+\d+ bytes/);
  assert.equal(existsSync(join(cwd,'workflow')),false);
  assert.match(install(1,'--repo','o/app','--profile','minimal','--agent','codex'), /no agent skills/);
  const out = install(0,'--repo','o/app','--profile','minimal','--backup');
  assert.doesNotMatch(out,/type \/setup/);
  assert.equal(existsSync(join(cwd,'workflow/tools/lib/shippass.d.mts')),false);
  assert.match(run(0,'workflow/tools/status.mjs'), /Next +Run node workflow\/tools\/gate.mjs/);
  assert.match(run(0,'workflow/tools/usage.mjs'), /Skills: 0 installed/);
  const diagnosis = run(1,'workflow/tools/doctor.mjs');
  assert.match(diagnosis, /minimal/);
  assert.match(diagnosis, /FIX  Dependencies.*typescript.*@types\/node/);
  assert.doesNotMatch(diagnosis, /@happy-dom/);
  install(0,'--rollback');
  assert.equal(existsSync(join(cwd,'workflow/record')),false);
});

test('usage reports direct observations and leaves unknown activity unclassified', t => {
  const { cwd, install } = project(t);
  install(0,'--repo','o/app','--lean');
  const root = join(cwd,'history');
  const usage = () => execFileSync(process.execPath,['workflow/tools/usage.mjs','--days','7'],
    {cwd,encoding:'utf8',env:{...process.env,CLAUDE_CONFIG_DIR:root}});
  const empty = usage();
  assert.match(empty,/Usage is unknown/);
  assert.doesNotMatch(empty,/No direct activity/);
  const records = join(root,'projects',cwd.replace(/[:\\/]/g,'-'));
  mkdirSync(records,{recursive:true});
  const read = path => ({type:'tool_use',name:'Read',input:{file_path:path}});
  const msg = (date,skill) => JSON.stringify({timestamp:date,type:'assistant',attributionSkill:skill,message:{content:[
    read('src/web/dom.ts'),{type:'tool_use',name:'Bash',input:{command:'npm run gate'}}]}});
  writeFileSync(join(records,'chat.jsonl'),[msg(new Date(),'setup'),msg(new Date(0),'build'),'{'].join('\n'));
  const activity = usage();
  assert.match(activity,/Guides: [1-9]/);
  assert.match(activity,/Skills: .*\n.*\bbuild\b/);
  assert.doesNotMatch(activity,/Skills: .*\n.*\bsetup\b/);
  assert.match(activity,/Modules with file mappings: [1-9]/);
  assert.doesNotMatch(activity,/Modules with file mappings: .*\n.*\bui\b/);
});

test('a fresh UI install chooses its first Look before drafting and keeps the decision across updates', t => {
  const { cwd, run, install } = project(t);
  install(0,'--repo','o/app','--profile','solo','--agent','codex','--with','ui');
  const read = path => readFileSync(join(cwd,path),'utf8');
  const check = () => run(0,'workflow/scripts/look.mjs','--plan','medium');
  const ui = read('.claude/skills/ui/SKILL.md');
  assert.match(ui, /## 0\.[\s\S]*look\.mjs --plan[\s\S]*## Short path/);
  assert.match(read('.claude/skills/ui/first-look.md'), /On approval, before shipping/);
  assert.match(read('.claude/skills/setup/SKILL.md'), /\/shape[\s\S]*arch\/design\.md/);
  assert.match(check(), /Look: choose once/);
  const approved = read('docs/STYLE.md').replace('## Look', '## Look\nCompact lists, warm paper and a single blue action.');
  writeFileSync(join(cwd,'docs/STYLE.md'),approved);
  install(0,'--update');
  assert.equal(read('docs/STYLE.md'), approved);
  assert.match(check(), /Look: recorded/);
});

test('Codex onboarding persists across updates and status follows the branch and ship pass', t => {
  const { cwd, run, install } = project(t);
  const git = (...args) => execFileSync('git', args, {cwd, encoding:'utf8'}).trim();
  const out = install(0,'--repo','o/app','--profile','solo','--agent','codex');
  assert.match(out,/\/hooks.*\$setup/);
  assert.ok(existsSync(join(cwd,'.agents/skills/setup/SKILL.md')));
  assert.equal(readConfig(cwd).harness.codex,true);
  assert.match(run(0,'workflow/tools/models.mjs','build','attempts=2'), /after 2 failed attempts/);
  assert.match(run(1,'workflow/tools/models.mjs','build','attempts=-2'), /Unknown option/);
  const record = join(cwd,'workflow/record');
  writeFileSync(record, readFileSync(record,'utf8').replace(/\r?\n/g,'\r\n'));
  assert.match(install(0,'--update'), /Codex.*\$next/);
  assert.match(run(1,'workflow/tools/doctor.mjs'), /OK +Agent files.*Codex/);
  const status = () => run(0,'workflow/tools/status.mjs');
  git('symbolic-ref','HEAD','refs/heads/export');
  assert.match(status(), /Cards +none linked/);
  git('config','branch.export.card','12,35');
  mkdirSync(join(cwd,'workflow/specs'),{recursive:true});
  writeFileSync(join(cwd,'workflow/specs/export.md'),'Owner approval: approved\n- Open: Check the export');
  git('add','-A');
  const tree = git('write-tree');
  recordShipPass(cwd,tree);
  assert.match(status(),/Branch +export[\s\S]*#12, #35[\s\S]*export.md \(approved\)[\s\S]*Check the export[\s\S]*Git files match recorded pass/);
  assert.equal(git('write-tree'),tree);
  writeFileSync(join(cwd,'workflow/specs/export.md'),'Owner approval: approved\n- Open: none');
  git('add','-A');
  recordShipPass(cwd,git('write-tree'));
  assert.match(status(),/Review the result with the owner before finishing/);
  assert.doesNotMatch(status(),/^Open /m);
  writeFileSync(join(cwd,'workflow/specs/export.md'),'Changed');
  assert.match(status(),/approval pending[\s\S]*Review the spec with the owner/);
  writeFileSync(join(cwd,'package.json'),'{}');
  assert.match(status(),/1 unstaged[\s\S]*previous pass unconfirmed/);
  rmSync(join(cwd,'workflow/specs'),{recursive:true,force:true});
  git('config','branch.export.kitApproved','2026-12-14');
  assert.match(status(),/Plan +approved \(2026-12-14, on card #12, #35\)/);
});

test('help lists profiles and options without a target', t => {
  const { run } = project(t);
  assert.match(run(0,resolve('install.mjs'),'--help'), /minimal[\s\S]*solo[\s\S]*product[\s\S]*team[\s\S]*--backup/);
});

test('script collisions keep project commands and give direct kit commands', t => {
  const { cwd, run, install } = project(t);
  const file = join(cwd,'package.json');
  const scripts = { gate:'echo custom', doctor:'echo custom' };
  writeFileSync(file, JSON.stringify({name:'demo',scripts}));
  const out = install(0,'--repo','o/app','--profile','minimal');
  assert.match(out,/Kept your npm run gate/);
  assert.match(out,/Next, .*node workflow\/tools\/doctor.mjs, then node workflow\/tools\/gate.mjs/);
  const pkg = JSON.parse(readFileSync(file,'utf8'));
  assert.equal(pkg.scripts.gate,scripts.gate);
  assert.equal(pkg.scripts.doctor,scripts.doctor);
  const commands = run(0,'workflow/tools/status.mjs','--commands');
  assert.match(commands,/node workflow\/tools\/gate.mjs +Check the current change/);
  assert.doesNotMatch(commands,/kit:usage|gate:ship/);
  assert.match(run(1,'workflow/tools/doctor.mjs'), /FIX  Gate.*gate expected/);
  pkg.scripts.gate = 'node workflow/tools/gate.mjs';
  writeFileSync(file, JSON.stringify(pkg));
  const packages = readFileSync(join(cwd,'workflow/record'),'utf8').match(/^packages=(.*)$/m)[1].split(',');
  for (const name of [...packages,'@biomejs/biome']) {
    const dir = join(cwd,'node_modules',name);
    mkdirSync(dir,{recursive:true});
    writeFileSync(join(dir,'package.json'),JSON.stringify({name}));
  }
  assert.match(run(1,'workflow/tools/doctor.mjs'), /Missing npm executables: tsx, tsc, knip, biome/);
  const bin = join(cwd,'node_modules','.bin');
  mkdirSync(bin);
  for (const name of ['tsx','tsc','knip','biome']) writeFileSync(join(bin,name + (process.platform === 'win32' ? '.cmd' : '')), '');
  assert.match(run(0,'workflow/tools/doctor.mjs'), /OK   Dependencies/);
});
