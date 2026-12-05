#!/usr/bin/env node
// Where the project's settings live (workflow/config/, lib/config.mjs): each file, what it answers and the settings it holds.
//   npm run config               every setting by file: the ones the project set, then the kit's defaults it keeps
//   npm run config -- <key>      one setting (security.egress, board, size.maxLines): its file and its value as the code reads it
import './lib/nowindow.mjs'; // no console window per child process on Windows (lib/nowindow.mjs): first, before anything starts one
import { execFileSync } from 'node:child_process';
import { CONFIG_DIR, FILES, fileFor, hasConfigFolder, LEGACY, readConfig, whereFrom } from './lib/config.mjs';

process.chdir(execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim());
const key = process.argv.slice(2).find((a) => !a.startsWith('--'));
const folder = hasConfigFolder();

if (key) {
  const value = key.split('.').reduce((v, k) => (v && typeof v === 'object' ? v[k] : undefined), readConfig());
  const own = whereFrom().find((x) => x.key === key.split('.')[0])?.from;
  const at = folder ? fileFor(key) : LEGACY;
  console.log(`${key}: ${at}${own === 'kit' ? ' (the kit\'s default: write it there to change it)' : ''}`);
  console.log(value === undefined ? '  not set' : JSON.stringify(value, null, 2).replace(/^/gm, '  '));
} else if (!folder) {
  console.log(`The settings are still in ${LEGACY}: the kit's installer with --update splits them into ${CONFIG_DIR}/.`);
} else {
  const from = whereFrom();
  for (const [name, { about }] of Object.entries(FILES)) {
    const path = `${CONFIG_DIR}/${name}.json`;
    const here = from.filter((x) => fileFor(x.key) === path);
    const own = here.filter((x) => x.from !== 'kit').map((x) => x.key), kit = here.filter((x) => x.from === 'kit').map((x) => x.key);
    console.log(`${path}: ${about}\n  set here: ${own.join(', ') || 'nothing'}${kit.length ? `\n  the kit's defaults: ${kit.join(', ')}` : ''}`);
  }
}
