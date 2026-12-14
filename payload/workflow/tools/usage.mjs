#!/usr/bin/env node
// Direct evidence from local Claude Code records only. Never print messages or file contents.
import './lib/nowindow.mjs';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { mainOf } from './lib/sessionclaims.mjs';
import { recordFiles } from './lib/sessionfiles.mjs';
import { usedIn } from './lib/sessioncost.mjs';

function activity(root, since) {
  const skills = new Set(), scripts = new Set(), paths = new Set();
  let chats = 0;
  for (const file of recordFiles(root, since)) {
    let active = false;
    for (const text of readFileSync(file, 'utf8').split('\n')) {
      let line;
      try { line = JSON.parse(text); } catch { continue; }
      if (!(Date.parse(line?.timestamp) >= since) || !['assistant', 'user'].includes(line.type)) continue;
      active = true;
      const used = usedIn(line);
      used.skills.forEach(s => skills.add(s));
      used.scripts.forEach(s => scripts.add(s));
      const calls = line.message?.content;
      if (!Array.isArray(calls)) continue;
      for (const c of calls) {
        const path = c?.input?.file_path;
        if (c?.type === 'tool_use' && typeof path === 'string') paths.add(path.replaceAll('\\', '/'));
      }
    }
    if (active) chats++;
  }
  const touched = file => [...paths].some(p => p === file || p.endsWith('/' + file));
  return { chats, skills, scripts, touched };
}

function report(days) {
  const root = mainOf(process.cwd());
  const read = path => readFileSync(join(root, path), 'utf8');
  const lines = read('workflow/record').split(/\r?\n/);
  const field = key => lines.find(l => l.startsWith(key + '='))?.slice(key.length + 1);
  const observed = activity(root, Date.now() - days * 86400000);
  console.log(`Local Claude Code activity over ${days} days · ${observed.chats} chat files with dated messages`);
  console.log('Other agents, indirect calls and manual use may be missing. No files are removed.');
  const scripts = JSON.parse(read('package.json')).scripts ?? {};
  const skillDir = join(root, '.claude/skills');
  const skills = existsSync(skillDir) ? readdirSync(skillDir).filter(s => existsSync(join(skillDir, s, 'SKILL.md'))) : [];
  const guides = lines.flatMap(l => /^sha \S+ (workflow\/guides\/.+\.md)$/.exec(l)?.[1] ?? [])
    .filter(p => existsSync(join(root,p)));
  const size = files => files.reduce((n, path) => n + statSync(join(root,path)).size, 0);
  const skillUsed = s => observed.skills.has(s) || observed.touched('.claude/skills/' + s + '/SKILL.md');
  function group(label, names, seen, files) {
    const unseen = names.filter(n => !seen(n)).sort();
    console.log(`${label}: ${names.length} installed` + (files ? `, ${size(files(names))} bytes` : ''));
    if (observed.chats) console.log(`  No direct activity for ${unseen.length}: ${unseen.join(', ') || 'none'}`);
  }
  group('Skills', skills, skillUsed, names => names.map(s => '.claude/skills/' + s + '/SKILL.md'));
  group('Guides', guides, observed.touched, names => names);
  group('Project npm scripts', Object.keys(scripts), s => observed.scripts.has(s));
  const modules = field('modules')?.split(',').filter(Boolean) ?? [];
  const files = m => JSON.parse(field('files.' + m) ?? '[]');
  const tracked = modules.filter(m => files(m).length);
  group('Modules with file mappings', tracked, m => files(m).some(path => observed.touched(path)
    || (path.startsWith('.claude/skills/') && skillUsed(path.split('/')[2]))
    || [...observed.scripts].some(s => scripts[s]?.includes(path))));
  for (const m of modules.filter(m => !tracked.includes(m))) console.log('  No file mapping for ' + m);
  if (!observed.chats) console.log('No dated chats found. Usage is unknown.');
}

const index = process.argv.indexOf('--days');
const days = index < 0 ? 30 : Number(process.argv[index + 1]);
if (Number.isSafeInteger(days) && days > 0) report(days);
else { console.error('Use --days with a positive whole number.'); process.exitCode = 1; }
