// The settings in workflow/config/ (payload/workflow/tools/lib/config.mjs, kit 4.75): the kit's defaults stay in step with the
// starter, the old single file splits without changing what any script reads, and an install writes the folder and keeps it.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { CONFIG_DIR, DEFAULTS, FILES, LEGACY, configFrom, fileFor, ownPart, readConfig, splitLegacy, updateConfig, withDefaults } from '../payload/workflow/tools/lib/config.mjs';

const kit = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const starter = () => JSON.parse(readFileSync(join(kit, 'starter', 'workflow/config.json'), 'utf8'));
const temp = () => mkdtempSync(join(tmpdir(), 'kit-config-'));
const put = (d, f, v) => { mkdirSync(join(d, f, '..'), { recursive: true }); writeFileSync(join(d, f), typeof v === 'string' ? v : JSON.stringify(v, null, 2)); };

describe('the kit\'s defaults', () => {
  it('are the starter\'s settings without the ones each project fills in', () => {
    const own = ownPart(starter());
    const leaves = (v, at) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.entries(v).flatMap(([k, x]) => leaves(x, `${at}.${k}`)) : [[at, v]]);
    for (const [at, v] of leaves(own, 'config')) assert.match(JSON.stringify(v), /\{\{[A-Z]+\}\}/, `${at} differs from the kit's default (payload/workflow/tools/lib/config-defaults.json) and is no placeholder`);
  });
  it('every top-level key has one file, and a key the kit does not know goes in project.json', () => {
    const all = Object.values(FILES).flatMap((f) => f.keys);
    assert.equal(new Set(all).size, all.length);
    for (const k of Object.keys(DEFAULTS)) assert.ok(all.includes(k), `${k} has a file`);
    assert.equal(fileFor('security.egress'), `${CONFIG_DIR}/security.json`);
    assert.equal(fileFor('somethingNew'), `${CONFIG_DIR}/project.json`);
  });
});

describe('own settings over the defaults', () => {
  it('objects merge key by key, lists and values replace, null turns a default off, and ownPart gives back what was set', () => {
    const own = { size: { maxLines: 300 }, checks: [{ name: 'mine', command: 'x' }], functions: null, seams: [{ name: 'a' }] };
    const full = withDefaults(own);
    assert.equal(full.size.maxLines, 300);
    assert.deepEqual(full.size.include, DEFAULTS.size.include);
    assert.deepEqual(full.checks, own.checks);
    assert.ok(!('functions' in full));
    assert.deepEqual(ownPart(full), own);
  });
  it('a key written in two files, or a file that is not JSON, is named', () => {
    const files = { [`${CONFIG_DIR}/code.json`]: '{ "size": {} }', [`${CONFIG_DIR}/rules.json`]: '{ "size": {} }' };
    assert.throws(() => configFrom((p) => files[p] ?? null), /"size" is set in both/);
    assert.throws(() => configFrom((p) => (p === `${CONFIG_DIR}/gate.json` ? '{ nope' : null)), /gate\.json is not valid JSON/);
  });
  it('a project with only the old file is read as it is, with no defaults', () => {
    assert.deepEqual(configFrom((p) => (p === LEGACY ? '{ "roots": ["lib"] }' : null)), { roots: ['lib'] });
    assert.deepEqual(configFrom(() => null), {});
  });
});

describe('the old file split', () => {
  it('every script reads the same settings after, the defaults are left out, and the file goes', () => {
    const d = temp();
    const was = JSON.parse(JSON.stringify(starter()).replace(/\{\{[A-Z]+\}\}/g, 'app'));
    delete was.functions;
    was.board.columns.push('Later');
    was.seams = [{ name: 'routes', implementations: ['src/routes/*.ts'] }];
    put(d, LEGACY, was);
    const said = splitLegacy(d);
    assert.equal(said.length, Object.keys(FILES).length);
    assert.ok(!existsSync(join(d, LEGACY)));
    const now = readConfig(d);
    was.ignoreChanged = was.ignoreChanged.map((g) => (g === LEGACY ? `${CONFIG_DIR}/**` : g));
    assert.deepEqual(now, was);
    const rules = JSON.parse(readFileSync(join(d, CONFIG_DIR, 'rules.json'), 'utf8'));
    assert.equal(rules.functions, null, 'a default the project did not have stays off');
    assert.ok(!('ratchets' in rules), 'a default left as it was is not copied in');
    assert.ok(JSON.parse(readFileSync(join(d, CONFIG_DIR, 'code.json'), 'utf8')).seams);
    rmSync(d, { recursive: true, force: true });
  });
  it('a change written by a command lands in the key\'s own file and leaves the others alone', () => {
    const d = temp();
    put(d, LEGACY, { ...JSON.parse(JSON.stringify(starter()).replace(/\{\{[A-Z]+\}\}/g, 'app')) });
    splitLegacy(d);
    const gate = readFileSync(join(d, CONFIG_DIR, 'gate.json'), 'utf8');
    assert.deepEqual(updateConfig(d, (c) => ({ ...c, board: { ...c.board, project: 7 } })), [`${CONFIG_DIR}/board.json`]);
    assert.equal(readConfig(d).board.project, 7);
    assert.equal(readFileSync(join(d, CONFIG_DIR, 'gate.json'), 'utf8'), gate);
    rmSync(d, { recursive: true, force: true });
  });
});

describe('an install', () => {
  it('writes the folder, not the old file; an update keeps the project\'s settings and its own layout', () => {
    const d = temp();
    spawnSync('git', ['init', '-q'], { cwd: d });
    const first = spawnSync(process.execPath, [join(kit, 'install.mjs'), d, '--repo', 'o/app'], { encoding: 'utf8' });
    assert.equal(first.status, 0, first.stderr);
    assert.ok(!existsSync(join(d, LEGACY)));
    assert.deepEqual(readdirSync(join(d, CONFIG_DIR)).sort(), [...Object.keys(FILES), 'models'].map((n) => `${n}.json`).sort());
    const models = join(d, CONFIG_DIR, 'models.json');
    writeFileSync(models, readFileSync(models, 'utf8').replace('gpt-6.3-astra', 'my-planner'));
    assert.equal(readConfig(d).board.repo, 'o/app');
    const board = join(d, CONFIG_DIR, 'board.json');
    writeFileSync(board, readFileSync(board, 'utf8').replace('"repo": "o/app"', '"repo": "o/app", "wip": 3'));
    // defaults turned off stay off: the update must not add them back (a whole key, and one inside an object)
    const gate = join(d, CONFIG_DIR, 'gate.json'), sessions = join(d, CONFIG_DIR, 'sessions.json');
    writeFileSync(gate, readFileSync(gate, 'utf8').replace(/\n}\s*$/, ',\n  "testSeconds": null\n}\n'));
    writeFileSync(sessions, readFileSync(sessions, 'utf8').replace('"prefix": "app"', '"prefix": "app", "env": null'));
    assert.equal(readConfig(d).testSeconds, undefined);
    const texts = () => Object.fromEntries(readdirSync(join(d, CONFIG_DIR)).map((f) => [f, readFileSync(join(d, CONFIG_DIR, f), 'utf8')]));
    const before = texts();
    const again = spawnSync(process.execPath, [join(kit, 'install.mjs'), d, '--update'], { encoding: 'utf8' });
    assert.equal(again.status, 0, again.stderr);
    assert.ok(!existsSync(join(d, LEGACY)));
    assert.deepEqual(texts(), before);
    assert.equal(readConfig(d).board.wip, 3);
    assert.ok(!('testSeconds' in readConfig(d)) && !('env' in readConfig(d).session));
    assert.doesNotMatch(again.stdout, /settings added to workflow\/config\/: .*testSeconds/);
    rmSync(d, { recursive: true, force: true });
  });
  it('a first install into a project with a long CLAUDE.md of its own raises its budget in rules.json', () => {
    const d = temp();
    spawnSync('git', ['init', '-q'], { cwd: d });
    writeFileSync(join(d, 'CLAUDE.md'), `# Mine\n\n${'Our own long notes about the project.\n'.repeat(520)}`);
    const r = spawnSync(process.execPath, [join(kit, 'install.mjs'), d, '--repo', 'o/app'], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.ok(readConfig(d).budget['CLAUDE.md'] >= Buffer.byteLength(readFileSync(join(d, 'CLAUDE.md'), 'utf8')));
    rmSync(d, { recursive: true, force: true });
  });
});
