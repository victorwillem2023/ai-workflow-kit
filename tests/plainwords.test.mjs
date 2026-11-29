// The sample answers in the skills are what agents copy when they talk to the owner. Each one reads in a minute,
// ends with what is needed from the owner, and uses none of the kit's own words (payload/workflow/guides/WORDS.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const words = readFileSync(join(root, 'payload/workflow/guides/WORDS.md'), 'utf8')
  .split('\n')
  .filter((l) => l.startsWith('| ') && !l.startsWith('| Kit word') && !l.startsWith('| ---'))
  .map((l) => l.split('|')[1].trim());

function mdFiles(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...mdFiles(p));
    else if (name.endsWith('.md')) out.push(p);
  }
  return out;
}

const skillDirs = [join(root, 'payload/.claude/skills')];
for (const m of readdirSync(join(root, 'modules'))) {
  try { if (statSync(join(root, 'modules', m, 'payload/.claude/skills')).isDirectory()) skillDirs.push(join(root, 'modules', m, 'payload/.claude/skills')); } catch {}
}

// A sample answer: a run of "> " lines with a "Needed from you:" line in it (briefs to subagents have none).
function samples(file) {
  const found = [];
  let block = [];
  for (const line of [...readFileSync(file, 'utf8').split(/\r?\n/), '']) {
    const quoted = /^\s*> /.exec(line);
    if (quoted) { block.push(line.slice(quoted[0].length)); continue; }
    if (block.some((l) => l.startsWith('Needed from you:'))) found.push(block);
    block = [];
  }
  return found;
}

const all = skillDirs.flatMap(mdFiles).flatMap((f) => samples(f).map((lines) => ({ file: f.slice(root.length + 1), lines })));

test('the word list is read', () => {
  assert.ok(words.includes('seam') && words.includes('step back'), words.join(', '));
});

test('there are sample answers to check', () => {
  assert.ok(all.length >= 8, `found ${all.length}`);
});

for (const { file, lines } of all) {
  test(`${file}: "${lines[0].slice(0, 40)}" reads in a minute, in plain words`, () => {
    const ask = lines.findIndex((l) => l.startsWith('Needed from you:'));
    assert.ok(ask >= lines.length - 2, 'it ends with "Needed from you:" (a line, wrapped at most once)');
    const text = lines.join(' ');
    const count = text.split(/\s+/).length;
    assert.ok(lines.length <= 9 && count <= 120, `${lines.length} lines, ${count} words: at most 9 lines and 120 words`);
    const long = lines.filter((l) => l.split(/\s+/).length > 30);
    assert.deepEqual(long, [], 'a line of at most 30 words: the rest comes on "details"');
    const used = words.filter((w) => new RegExp(`(^|[^\\w])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(s)?([^\\w]|$)`, 'i').test(text));
    assert.deepEqual(used, [], `kit words in a sample answer: say what they mean (payload/workflow/guides/WORDS.md)`);
  });
}
