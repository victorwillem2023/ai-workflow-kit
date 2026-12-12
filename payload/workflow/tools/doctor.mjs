#!/usr/bin/env node
// Local diagnostics. No provider calls, package installs or updates.
import './lib/nowindow.mjs';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readConfig } from './lib/config.mjs';
import { readLevels } from './lib/levels.mjs';
import { readModels, resolve } from './models.mjs';

const read = file => readFileSync(file, 'utf8');
const run = (bin, ...args) => spawnSync(bin, args, { encoding: 'utf8', timeout: 30000 });
function check(label, probe, fix, optional = false) {
  try {
    const value = probe();
    if (value) { console.log('OK   ' + label + (value === true ? '' : '  ' + value)); return; }
  } catch (error) { fix += ' (' + error.message + ')'; }
  console.log((optional ? 'NOTE ' : 'FIX  ') + label + '  ' + fix);
  if (!optional) process.exitCode = 1;
}

const record = existsSync('workflow/record') ? read('workflow/record') : '';
const field = key => record.split('\n').find(line => line.startsWith(key + '='))?.slice(key.length + 1).trim();
const minimal = field('profile') === 'minimal';
check('Node ' + process.version, () => Number(process.versions.node.split('.')[0]) >= 26, 'Install Node 26 or newer.');
check('Git project', () => run('git', 'rev-parse', '--show-toplevel').status === 0, 'Run in a Git project.');
check('Kit', () => field('version') && [field('version'), field('profile'), field('lang'), field('modules')].filter(Boolean).join(' / '), 'Re-run the installer from the kit.');
check('Settings', () => existsSync('workflow/config/project.json') && readConfig() && true, 'Check workflow/config and run npm run config.');
check('Phase', () => {
  const levels = readLevels(read('workflow/levels.json'));
  if (levels.problems?.length) throw Error(levels.problems.join(', '));
  return levels.phase;
}, 'Check workflow/levels.json.');
check('Gate', () => existsSync('workflow/tools/gate.mjs') && Boolean(JSON.parse(read('package.json')).scripts?.gate), 'Restore the gate script with the installer.');
if (!minimal) {
  check('GitHub CLI', () => run('gh', '--version').status === 0, 'Install gh to use the board.', true);
  check('Model routes', () => {
    const c = readModels();
    if (!c) return false;
    for (const task of Object.keys(c.assignments)) resolve(c, task);
    return Object.keys(c.assignments).length + ' tasks';
  }, 'Check workflow/config/models.json and run npm run models.');
  check('Agent files', () => run(process.execPath, 'workflow/tools/harness.mjs', '--check').status === 0, 'Run npm run harness -- --check and regenerate stale files with npm run harness.');
}
check('Local kit version', () => {
  const kit = run('git', 'config', '--local', '--get', 'workflow.kit').stdout?.trim();
  if (!kit || !existsSync(join(kit, 'VERSION'))) return false;
  const version = read(join(kit, 'VERSION')).trim();
  if (version.replace(/^v/, '') !== field('version')?.replace(/^v/, '')) throw Error('local kit ' + version);
  return version;
}, 'Check the local kit path and preview an update with --dry-run.', true);
if (!minimal) console.log('First visit? Start with /setup. After setup, use /next.');
