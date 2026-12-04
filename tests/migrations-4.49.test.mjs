// Kit 4.49.0: the knip settings count @babel/parser, the change page's code reader, as used.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { knipWithReader, packageWithReader } from '../migrations/4.49.0-code-reader.mjs';

describe('4.49.0 the code reader in the knip settings', () => {
  it('adds the parser to the list as written, or a list when there is none, and runs once', () => {
    const one = knipWithReader('{\n  "ignore": ["workflow/**"],\n  "ignoreDependencies": ["@biomejs/biome"]\n}\n');
    assert.equal(one, '{\n  "ignore": ["workflow/**"],\n  "ignoreDependencies": ["@biomejs/biome", "@babel/parser"]\n}\n');
    assert.equal(knipWithReader(one), null);
    assert.deepEqual(JSON.parse(knipWithReader('{ "ignoreDependencies": [] }')).ignoreDependencies, ['@babel/parser']);
    assert.deepEqual(JSON.parse(knipWithReader('{\r\n  "ignore": []\r\n}')).ignoreDependencies, ['@babel/parser']);
    assert.match(knipWithReader('{\n  // ours\n  "ignoreDependencies": ["x"]\n}'), /\/\/ ours\n {2}"ignoreDependencies": \["x", "@babel\/parser"\]/, 'a knip.jsonc keeps its comments');
    assert.equal(knipWithReader('not json'), null, 'a file it cannot read is left alone');
    assert.match(knipWithReader('{ "ignoreDependencies": ["x",] }'), /\["x", "@babel\/parser"\]/, 'a trailing comma is not doubled');
    const ws = knipWithReader('{ "workspaces": { "a": { "ignoreDependencies": ["x"] } } }');
    assert.deepEqual([JSON.parse(ws).ignoreDependencies, JSON.parse(ws).workspaces.a.ignoreDependencies], [['@babel/parser'], ['x']], "a workspace's own list is not the root's");
  });
  it('adds it to the knip settings inside package.json, and leaves a package.json without them alone', () => {
    const pkg = packageWithReader('{\n  "name": "a",\n  "knip": { "ignore": [] }\n}\n');
    assert.deepEqual(JSON.parse(pkg).knip, { ignore: [], ignoreDependencies: ['@babel/parser'] });
    assert.equal(packageWithReader(pkg), null);
    assert.equal(packageWithReader('{ "name": "a" }'), null);
  });
});
