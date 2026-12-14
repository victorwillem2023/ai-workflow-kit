import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { dryRun } from './install-plan.mjs';
import { PROFILES } from './install-choices.mjs';
import { agents } from './payload/workflow/tools/lib/onboarding.mjs';

const flags = new Set(['--force', '--check', '--update', '--lean', '--full', '--dry-run', '--uninstall', '--backup', '--rollback']);
const values = new Set(['--agent', '--project', '--repo', '--prefix', '--modules', '--lang', '--profile', '--skip', '--take', '--stage', '--with', '--without', '--kit-path']);

export function validateArgs(args) {
  const seen = new Set();
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    if (!i && !key.startsWith('-')) continue;
    if (!flags.has(key) && !values.has(key)) throw Error('Unknown option ' + key + (key === '--dryrun' ? '. Did you mean --dry-run?' : ''));
    if (seen.has(key)) throw Error('Repeated option ' + key);
    seen.add(key);
    if (values.has(key) && (!args[++i]?.trim() || args[i].startsWith('--'))) throw Error('Missing value for ' + key);
  }
  for (const group of [['--lean', '--full', '--profile'], ['--check', '--uninstall', '--backup'], ['--force', '--update']]) {
    const chosen = group.filter(x => seen.has(x));
    if (chosen.length > 1) throw Error('Conflicting options ' + chosen.join(' '));
  }
  if (seen.has('--rollback') && [...seen].some(k => !['--rollback', '--dry-run'].includes(k))) throw Error('Use --rollback alone or with --dry-run');
  if (seen.has('--agent')) {
    const agent = args[args.indexOf('--agent') + 1];
    if (!Object.hasOwn(agents, agent)) throw Error('Choose --agent ' + Object.keys(agents).join('|'));
    if (seen.has('--check') || seen.has('--uninstall')) throw Error('Use --agent when installing or updating.');
  }
}

// Dispatch before migrations, including on projects with a legacy record.
export async function prepare(args, kit) {
  if (args.includes('--help') || args.includes('-h')) {
    console.log([
      'Usage: node install.mjs <target-folder> [options]',
      'Run from the kit with an existing Git project as the target.',
      '  node install.mjs ../my-app --profile solo --dry-run',
      '  node install.mjs ../my-app --profile solo --agent codex',
      '  --agent ' + Object.keys(agents).join('|') + ' enables the selected agent and keeps other integrations.',
      '  node install.mjs ../my-app --update --backup',
      '  node install.mjs ../my-app --rollback --dry-run',
      '', 'Profiles (--profile <name>, default product on first install)',
      ...Object.entries(PROFILES).map(([name, p]) => '  ' + name + '  ' + p.what),
      '', 'Flags: ' + [...flags, '--help', '-h'].join(' '),
      'Options taking a value: ' + [...values].join(' '),
      'Use --dry-run to preview changes. See README.md for setup and recovery.',
    ].join('\n'));
    return 0;
  }
  validateArgs(args);
  if (!args[0] || args[0].startsWith('-')) throw Error('Usage: node install.mjs <target-folder> [options]');
  const target = resolve(args[0]);
  if (!existsSync(target)) throw Error(target + ' does not exist. Make the project folder (and git init) first.');
  if (args.includes('--rollback')) return (await import('./install-backup.mjs')).restore(target, args.includes('--dry-run'));
  if (args.includes('--dry-run')) return dryRun({ kit, target, args: args.filter(a => !['--dry-run', '--backup'].includes(a)) });
  if (args.includes('--backup')) return (await import('./install-backup.mjs')).backup(target, kit, args);
}

export function generate(target, gateOnly, kitPath) {
  function run(label, bin, args) {
    const result = spawnSync(bin, args, { cwd: target, encoding: 'utf8' });
    if (result.status === 0) return result.stdout.trim();
    const why = result.error?.message || result.stderr?.trim() || result.stdout?.trim() || result.signal || 'exit ' + result.status;
    console.error(label + ' failed. Retry in the project with ' + [bin, ...args].join(' ') + '\n' + why);
    process.exitCode = 1;
    return label + ' failed';
  }
  const map = 'docs/flow/build-requests.mjs';
  if (existsSync(join(target, map))) run('Request pages', process.execPath, [map]);
  const line = gateOnly ? 'harness: none (the minimal profile has no commands)' : run('Harness', process.execPath, ['workflow/tools/harness.mjs']);
  run('Kit location', 'git', ['config', '--local', 'workflow.kit', kitPath]);
  return line;
}
