// Who made what the app uses, and whether we may (no I/O here). Every outside host the code calls and every data file in the
// project (heights, map tiles, routes, tables, fonts) belongs to an entry in `licences` (workflow/config/security.json): its
// licence, the page that says so, and whether use in a product for others is allowed (commercial: yes, no or unchecked).
// Why: data under a non-commercial licence, built on unnoticed, has to be swapped out before anyone else may use the app
// (workflow/guides/LICENCES.md). In a prototype a gap is advice; once other people use it (pilot, production) it fails. A project
// for its owner alone (`project.audience` "me") is not checked (lib/policy.mjs): its own use is what a non-commercial licence allows.
// The project's scripts are read too: a script that downloads data is how data comes in. A host it only talks to (a deploy API)
// is an entry with "data": false and why.
import { allowed, outboundHosts } from './network.mjs';
import { matchesAny } from './glob.mjs';

/** A file that holds data someone made: heights, map data and tiles, routes and tracks, tables, fonts. */
export const DATA_FILE = /\.(hgt|tiff?|dem|asc|bil|dt[012]|rd5|pbf|osm|o5m|mbtiles|pmtiles|geojson|topojson|gpx|kml|kmz|fit|shp|gpkg|csv|tsv|parquet|ttf|otf|woff2?)$/i;
/** Words in a licence that keep it out of a product for others. */
export const NOT_COMMERCIAL = /\bnon[- ]?commercial\b|\bCC[- ]?BY[- ](?:SA[- ])?NC\b|\bBY-NC\b|\bnot for commercial\b|\bresearch (?:use |purposes )?only\b|\bpersonal use only\b/i;
/** The answers `commercial` takes. */
export const ANSWERS = ['yes', 'no', 'unchecked'];
const NOTICE = /(?:^|\/)(?:licen[cs]e|notice|copying|attribution|readme)[^/]*$/i;
// the kit's own folders (its tools call GitHub) and the tests with their fixtures: none of it ships with the app
const KIT = /^(?:workflow|\.github|\.claude)\//;
const TESTS = /(?:^|\/)(?:tests?|__tests__|fixtures|testdata|spec)\/|\.(?:test|spec)\.|_test\./;
// what the app can show a credit in
const SHOWN = /\.(?:[mc]?[jt]sx?|html?|svelte|vue|astro|json|py|go|rs)$/i;
const folderOf = (f) => (f.includes('/') ? f.slice(0, f.lastIndexOf('/')) : '');

/**
 * What the check reads, from the project's files (paths from its top, / separated; read(path) -> text or null):
 * hosts (host -> [file:line]), data (paths), notices (path -> text, a licence or readme beside the data), shown (the text a credit can be in).
 */
export function licenceInputs({ paths, read, isCode, isTest }) {
  const mine = paths.filter((f) => !KIT.test(f) && !TESTS.test(f) && !isTest(f));
  const code = new Map(mine.filter((f) => isCode(f)).map((f) => [f, read(f) ?? '']));
  const data = mine.filter((f) => DATA_FILE.test(f));
  const folders = new Set(data.map(folderOf).filter(Boolean));
  // a notice in a data file's folder or a folder above it, never the project's own at the top
  const near = (f) => { const d = folderOf(f); return d && [...folders].some((x) => x === d || x.startsWith(`${d}/`)); };
  const notices = new Map(mine.filter((f) => NOTICE.test(f) && near(f)).map((f) => [f, read(f) ?? '']));
  // (a comment shows nothing: a credit only in one does not count)
  const shown = [...code.values(), ...mine.filter((f) => !isCode(f) && SHOWN.test(f) && !DATA_FILE.test(f)).map((f) => read(f) ?? '')].join('\n')
    .split('\n').filter((l) => !/^\s*(?:\/\/|\*|\/\*|#|<!--)/.test(l)).map((l) => l.replace(/\s\/\/\s.*$/, '')).join('\n');
  return { hosts: outboundHosts(code), data, notices, shown };
}

/** licenceInputs for a project's settings, code counted as the gate counts it (gate.mjs listFiles): under `roots`, not in `skipFiles`. */
export function projectInputs({ config, paths, read, isCode, isTest }) {
  const code = (f) => isCode(f) && (config.roots ?? []).some((r) => f.startsWith(`${r}/`)) && !matchesAny(f, config.skipFiles ?? []);
  return licenceInputs({ paths, read, isCode: code, isTest });
}

const said = (list, n = 3) => `${list.slice(0, n).join(', ')}${list.length > n ? ` and ${list.length - n} more` : ''}`;

/**
 * The verdict: { fail: [line], advise: [line], note }. `licences` is the list from the settings (not an array: none yet, which
 * is advice in every phase, so a project updated to this kit is told, never stopped); in a prototype every gap is advice.
 */
export function licenceVerdict({ licences: sources, hosts, data, notices, shown = '', matches, phase }) {
  if (!Array.isArray(sources)) {
    if (!hosts.size && !data.length) return { fail: [], advise: [], note: 'no outside host or data file' };
    return { fail: [], advise: [`nobody has checked the licences yet: the code calls ${hosts.size} outside host${hosts.size === 1 ? '' : 's'} and the project holds ${data.length} data file${data.length === 1 ? '' : 's'}, and none of them is on a list saying who made it and whether a product for others may use it. npm run licences -- --draft writes the list to fill in`], note: '' };
  }
  const gaps = [], advise = [];
  const name = (e, i) => (e?.name ? `"${e.name}"` : `entry ${i + 1}`);
  sources.forEach((e, i) => {
    // (a host the app takes nothing from: a page people open, a name in a file format; it says why instead of a licence)
    if (e?.data === false) { if (!e.why) gaps.push(`licences: ${name(e, i)} says the app takes no data from it without saying why ("why")`); return; }
    if (!ANSWERS.includes(e?.commercial)) gaps.push(`licences: ${name(e, i)} has commercial "${e?.commercial ?? ''}"; it is yes, no or unchecked`);
    else if (e.commercial !== 'unchecked' && (!e.licence || !e.terms)) gaps.push(`licences: ${name(e, i)} says ${e.commercial} without the licence and the page that says so ("licence", "terms")`);
  });
  const uses = sources.map((e) => ({ e, hosts: [...hosts.keys()].filter((h) => allowed(h, e?.hosts ?? [])), files: data.filter((f) => matches(f, e?.files ?? [])) }));
  // what no entry covers: each host, and the data files by folder, with a notice there that says non-commercial
  for (const [h, at] of hosts) if (!uses.some((u) => u.hosts.includes(h))) gaps.push(`${at[0]} calls ${h}, which no entry in licences covers: read its terms and add it`);
  const loose = new Map();
  for (const f of data) if (!uses.some((u) => u.files.includes(f))) loose.set(folderOf(f), [...(loose.get(folderOf(f)) ?? []), f]);
  const ncNotice = (folder) => [...notices].find(([n, t]) => (folder === folderOf(n) || folder.startsWith(`${folderOf(n)}/`)) && NOT_COMMERCIAL.test(t));
  for (const [folder, files] of loose) {
    const nc = ncNotice(folder);
    gaps.push(`${folder || 'the top folder'} holds ${files.length} data file${files.length === 1 ? '' : 's'} (${said(files.map((f) => f.slice(folder ? folder.length + 1 : 0)))}) that no entry in licences covers${nc ? `, and ${nc[0]} says "${NOT_COMMERCIAL.exec(nc[1])[0]}"` : ''}`);
  }
  for (const [i, { e, hosts: hs, files }] of uses.entries()) {
    if (e?.data === false) continue;
    const where = [...hs.map((h) => `${hosts.get(h)[0]} (${h})`), ...(files.length ? [said(files)] : [])];
    if (e?.commercial === 'no') {
      if (where.length) gaps.push(`${name(e, i)} may not be used in a product for others (${e.licence}, ${e.terms}), and ${said(where, 2)} uses it: swap it for a source that allows it, or take it out`);
      else advise.push(`${name(e, i)} is listed as not allowed and nothing uses it any more: take its entry out`);
    }
    if (e?.commercial === 'unchecked') gaps.push(`${name(e, i)}: nobody has read its licence yet: read its terms and set commercial to yes or no`);
    if (e?.commercial === 'yes') {
      const nc = NOT_COMMERCIAL.exec(String(e.licence ?? ''));
      if (nc) gaps.push(`${name(e, i)} is marked as allowed, but its licence says "${nc[0]}": read its terms again`);
      const notice = [...new Set(files.map(folderOf))].map(ncNotice).find(Boolean);
      if (notice) advise.push(`${notice[0]} says "${NOT_COMMERCIAL.exec(notice[1])[0]}", and ${name(e, i)} is marked as allowed: make sure the part you ship is not under it`);
    }
    if (e?.credit && where.length && !shown.includes(e.credit)) advise.push(`${name(e, i)} asks for the credit "${e.credit}", which the app never shows: put it where its data is shown (the map's corner, an About page)`);
  }
  if (phase === 'prototype') return { fail: [], advise: [...gaps, ...advise], note: gaps.length ? '' : `${sources.length} listed, each allowed` };
  return { fail: gaps, advise, note: `${sources.length} listed, each allowed` };
}

/** The entries to fill in for what no entry covers: one per host, one per folder of data (commercial "unchecked"). */
export function draftEntries({ licences: sources, hosts, data, matches }) {
  const list = Array.isArray(sources) ? sources : [];
  const out = [];
  for (const h of hosts.keys()) if (!list.some((e) => allowed(h, e?.hosts ?? [])) && !out.some((e) => e.hosts.includes(h))) out.push({ name: h, hosts: [h], licence: '', terms: '', commercial: 'unchecked' });
  for (const f of data) {
    if (list.some((e) => matches(f, e?.files ?? []))) continue;
    const glob = folderOf(f) ? `${folderOf(f)}/**` : f;
    if (!out.some((e) => e.files?.includes(glob))) out.push({ name: folderOf(f) || f, files: [glob], licence: '', terms: '', commercial: 'unchecked' });
  }
  return out;
}
