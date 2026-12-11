// The licences check (lib/licences.mjs): every outside host and data file is on the list, and each may be used by a product for others.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { draftEntries, licenceInputs, licenceVerdict } from '../../workflow/tools/lib/licences.mjs';
import { matchesAny } from '../../workflow/tools/lib/glob.mjs';

const project = (files: Record<string, string>) => licenceInputs({
  paths: Object.keys(files), read: (f) => files[f] ?? null, isCode: (f) => /\.ts$/.test(f), isTest: (f) => f.startsWith('tests/'),
});
const terrain = { name: 'Terrain', hosts: ['tiles.example-maps.org'], licence: 'CC BY 4.0', terms: 'https://example-maps.org/terms', commercial: 'yes', credit: '© Example Maps' };
const code = { 'src/map.ts': "const url = 'https://tiles.example-maps.org/{z}/{x}/{y}.png';\nexport const credit = '© Example Maps';" };
const verdict = (licences: unknown, files: Record<string, string>, phase = 'pilot') =>
  licenceVerdict({ licences: licences as never, ...project(files), matches: matchesAny, phase });

describe('licences', () => {
  it('passes when every host and data file is listed and allowed', () => {
    const v = verdict([terrain, { name: 'Heights', files: ['data/dem/**'], licence: 'CC0', terms: 'https://x.org', commercial: 'yes' }], { ...code, 'data/dem/n45e006.hgt': '' });
    assert.deepEqual([v.fail, v.advise], [[], []]);
  });
  it('fails on a host and a data folder no entry covers, naming a notice there that says non-commercial', () => {
    const v = verdict([], { ...code, 'data/dem/n45e006.hgt': '', 'data/dem/n46e006.hgt': '', 'data/README.md': 'Licence: CC BY-NC 4.0' });
    assert.equal(v.fail.length, 2);
    assert.match(v.fail[0], /calls tiles\.example-maps\.org, which no entry in licences covers/);
    assert.match(v.fail[1], /data\/dem holds 2 data files .*data\/README\.md says "CC BY-NC"/);
  });
  it('fails on a source that is not allowed while something uses it, and on one nobody checked', () => {
    const v = verdict([{ ...terrain, commercial: 'no', licence: 'CC BY-NC 4.0' }, { name: 'Fonts', files: ['src/fonts/**'], commercial: 'unchecked' }], { ...code, 'src/fonts/a.woff2': '' });
    assert.equal(v.fail.length, 2);
    assert.match(v.fail[0], /"Terrain" may not be used in a product for others .*src\/map\.ts:1/);
    assert.match(v.fail[1], /"Fonts": nobody has read its licence yet/);
  });
  it('fails on an entry marked allowed whose licence says non-commercial, or with no licence or terms page', () => {
    const v = verdict([{ ...terrain, licence: 'CC BY-NC-SA 4.0' }, { name: 'X', hosts: [], commercial: 'yes' }], code);
    assert.match(v.fail.join('\n'), /"X" says yes without the licence/);
    assert.match(v.fail.join('\n'), /"Terrain" is marked as allowed, but its licence says "CC BY-NC"/);
  });
  it('only advises in a prototype, and when there is no list yet in any phase', () => {
    assert.deepEqual(verdict([], code, 'prototype').fail, []);
    assert.equal(verdict([], code, 'prototype').advise.length, 1);
    const none = verdict(undefined, code, 'production');
    assert.deepEqual(none.fail, []);
    assert.match(none.advise[0], /nobody has checked the licences yet: the code calls 1 outside host/);
    assert.deepEqual(verdict(undefined, {}, 'production').advise, [], 'nothing from outside: nothing to say');
  });
  it('does not count a credit written only in a comment', () => {
    const v = verdict([terrain], { 'src/map.ts': "const url = 'https://tiles.example-maps.org/a.png'; // © Example Maps" });
    assert.match(v.advise[0], /asks for the credit "© Example Maps", which the app never shows/);
  });
  it('advises on a credit the app never shows, and on a not-allowed entry nothing uses any more', () => {
    const v = verdict([{ ...terrain, credit: 'Terrain: Example Maps' }, { ...terrain, name: 'Old', hosts: ['old.example-maps.org'], commercial: 'no' }], code);
    assert.deepEqual(v.fail, []);
    assert.match(v.advise[0], /asks for the credit "Terrain: Example Maps", which the app never shows/);
    assert.match(v.advise[1], /"Old" is listed as not allowed and nothing uses it any more/);
  });
  it('leaves tests, their fixtures and the kit\'s own folders out', () => {
    assert.deepEqual(verdict([], { 'tests/fixtures/a.gpx': '', 'src/fixtures/b.geojson': '', 'tests/cases.ts': "fetch('https://x.org/a')", 'workflow/tools/x.ts': "fetch('https://api.github.com/x')" }).fail, []);
  });
  it('takes a host the app takes no data from when the entry says why', () => {
    const links = { 'src/stays.ts': "const url = 'https://www.booking.com/searchresults.html';" };
    assert.deepEqual(verdict([{ name: 'Links people open', hosts: ['www.booking.com'], data: false, why: 'a search people open themselves' }], links).fail, []);
    assert.match(verdict([{ name: 'Links', hosts: ['www.booking.com'], data: false }], links).fail[0], /"Links" says the app takes no data from it without saying why/);
  });
  it('drafts an unchecked entry per host not listed and per data folder', () => {
    const p = project({ ...code, 'data/dem/a.hgt': '', 'data/dem/b.hgt': '' });
    assert.deepEqual(draftEntries({ licences: undefined, ...p, matches: matchesAny }).map((e) => [e.name, e.commercial, e.hosts ?? e.files]), [
      ['tiles.example-maps.org', 'unchecked', ['tiles.example-maps.org']], ['data/dem', 'unchecked', ['data/dem/**']]]);
    assert.deepEqual(draftEntries({ licences: [terrain], ...p, matches: matchesAny }).map((e) => e.name), ['data/dem']);
  });
});
