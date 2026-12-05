#!/usr/bin/env node
// The shape of the code, flow by flow: npm run anatomy (lib/anatomy.mjs, lib/likeness.mjs). Changes nothing.
//   npm run anatomy                    the flows, worst first: shared steps, kind checks in them, repeated rules, look-alikes, fixes
//   npm run anatomy -- --flow <name>   one flow in full, each finding with its file and line (what /anatomy reads)
//   npm run anatomy -- --flow <name> --page   writes docs/anatomy/<flow>.md's skeleton when it has none (its files and findings; the jobs are the agent's)
//   npm run anatomy -- --short <flow | file | area>   the short round of a step back: the flow's page, what keeps coming back, the last five ships
//   npm run anatomy -- --kept <part>   the owner kept the shape: the step back stays quiet there until a new repair
//   npm run anatomy -- --seams         the seams to propose: each kind the code asks about in three or more shared steps that no seam names yet
//   npm run anatomy -- --json          the same as data
// Flows: the `seams` in workflow/config/code.json (lib/seams.mjs) and `anatomy.flows`, ({ "<flow>": { "files": ["<glob>"], "values": ["<kind>"], "flags": ["<property>"] } }), else the app
// map's kinds; and always each kind the code asks about (`shape === 'summit'` in several files). Pages: docs/anatomy/<flow>.md (/anatomy writes them).
import './lib/nowindow.mjs'; // no console window per child process on Windows (lib/nowindow.mjs): first, before anything starts one
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { codeFiles, flowsFor, flowsOf } from './lib/flows.mjs';
import { comingBack } from './lib/shipped.mjs';
import { countPatterns } from './lib/ratchet.mjs';
import { shippedRecords } from './lib/codestate.mjs';
import { addShortRound } from './lib/stepskip.mjs';
import { anatomyTable, codeKinds, comparisons, fixesPerFlow, flagsOf, flowDetail, pageSkeleton, pageStates, scoreFlows, shortLines, slug } from './lib/anatomy.mjs';
import { lookAlikes, repeatedRules } from './lib/likeness.mjs';
import { proposeSeams } from './lib/seams.mjs';
import { readConfig } from './lib/config.mjs';
import { namePathsInOutput } from './lib/names.mjs';


const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
process.chdir(root);
// each path it prints said by the project's name for it first, so the agent can say it that way (workflow/names.json)
namePathsInOutput();
const argv = process.argv.slice(2);
const value = (flag) => (argv.includes(flag) ? argv[argv.indexOf(flag) + 1] : undefined);
const config = readConfig();

// the owner kept the shape after the short round (A): the step back stays quiet on the part it named (an area or a file) until
// a new repair touches it (lib/stepskip.mjs quietParts); picking the reshape (B) keeps it, so the fix waits for that card
if (argv.includes('--kept')) {
  const part = String(value('--kept') ?? '').trim();
  if (!part || part.startsWith('--')) { console.error('anatomy: --kept <the part the step back named>'); process.exit(1); }
  if (!addShortRound(root, { part })) { console.error('anatomy: --kept needs a git repository to keep it in (its common folder): nothing kept, the step back still asks'); process.exit(1); }
  console.log(`anatomy: the shape of ${part} is kept; the step back stays quiet there until a new bug or code health fix lands there`);
  process.exit(0);
}

// the short round reads no code: the flows, the page and the records are enough, so it answers at once
if (argv.includes('--short')) {
  const part = String(value('--short') ?? '').trim();
  if (!part || part.startsWith('--')) { console.error('anatomy: --short <flow | file | area>'); process.exit(1); }
  const records = shippedRecords(root);
  const flows = await flowsOf(root, config);
  // an area of the config, or one only the records still name (a label renamed since)
  const area = [...new Set([...(config.board?.labels?.areas ?? []), ...records.flatMap((r) => r.areas ?? [])])].find((a) => slug(a.replace(/^area:\s*/i, '')) === slug(part.replace(/^area:\s*/i, '')));
  const byName = flows.filter((f) => slug(f.name) === slug(part));
  // an area: what its last five ships changed (its code, no docs or tests), where its step back looks
  const ofArea = (a) => [...new Set(records.filter((r) => (r.areas ?? []).includes(a)).slice(-5).flatMap((r) => r.files).filter((f) => !/\.md$|^docs\/|(^|\/)tests?\/|\.test\./.test(f)))];
  const partFiles = byName.length ? [...byName[0].files] : area ? ofArea(area) : [part.replace(/\\/g, '/')];
  const found = byName.length ? byName : flowsFor(partFiles, flows);
  const withText = found.map((f) => ({ ...f, text: f.page ? readFileSync(f.page, 'utf8') : '' }));
  console.log(shortLines({ part, flows: withText, files: [...new Set([...partFiles, ...found.flatMap((f) => [...f.files])])], back: comingBack(records).files, records }).join('\n'));
  process.exit(0);
}
const files = new Map(codeFiles(root, config).map((f) => [f, readFileSync(f, 'utf8')]));

/** Fix commits of the last 4 weeks and the shipped records of bug cards: [{ id, at, files }]. */
function recentFixes() {
  let log = '';
  try { log = execFileSync('git', ['log', '--since=28.days', '--no-merges', '--name-only', '--format=@%h %cI %s'], { encoding: 'utf8', maxBuffer: 64 << 20 }); } catch { /* no history */ }
  const commits = log.split('\n@').map((b) => b.replace(/^@/, '').split('\n')).filter((b) => /\b(fix(es|ed)?|bug|broke|wrong|no longer)\b/i.test(b[0] ?? ''))
    .map(([head, ...fs]) => ({ id: head.split(' ')[0], at: head.split(' ')[1], files: fs.filter(Boolean) }));
  const records = shippedRecords(root).filter((r) => r.type === 'bug').map((r) => ({ id: r.cards.length ? r.cards.map((c) => `#${c}`).join('+') : r.topic, at: r.at, files: r.files }));
  return [...commits, ...records];
}

const kinds = codeKinds(comparisons(files));
// --seams: what /setup and an update propose to the owner; nothing is written (the owner's yes puts an entry in the config)
if (argv.includes('--seams')) {
  const p = proposeSeams(kinds, config.seams);
  if (argv.includes('--json')) console.log(JSON.stringify(p));
  else if (!p.length) console.log('anatomy: no seam to propose: no kind is asked about in three or more shared steps that a seam does not name');
  else console.log(['seams to propose (each a kind the code asks about in shared steps; the interface and the kinds\' files are filled in with the owner):', ...p.slice(0, 5).map((s) => `- ${s.name}${s.adds ? ' (a seam already: these values go in it)' : ''}: ${s.values.join(', ')}, asked about in ${s.steps} shared steps: ${JSON.stringify(s.entry)}`), ...(p.length > 5 ? [`(${p.length - 5} more with --json)`] : [])].join('\n'));
  process.exit(0);
}
const named = await flowsOf(root, config, [...files.keys()]);
const flows = [...named, ...kinds];
const sharedSet = new Set(kinds.flatMap((k) => k.checks).filter((c) => c.shared).map((c) => c.file));
const ratchets = [...sharedSet].flatMap((f) => Object.entries(countPatterns(new Map([[f, files.get(f) ?? '']]), (config.ratchets ?? []).filter((r) => !/escape/i.test(r.name)))).filter(([, n]) => n > 0).map(([name, n]) => ({ file: f, name, n })));
const flags = new Map(named.map((fl) => [fl.name, flagsOf(fl, files)]));
const found = { flags, ratchets, rules: repeatedRules(files), alikes: lookAlikes(files), fixes: fixesPerFlow(flows, recentFixes()) };
const pagesDir = join(root, 'docs', 'anatomy');
const pages = existsSync(pagesDir) ? pageStates(readdirSync(pagesDir).filter((f) => f.endsWith('.md')).map((f) => ({ name: f.replace(/\.md$/, ''), text: readFileSync(join(pagesDir, f), 'utf8') }))) : [];
const rows = scoreFlows(flows, kinds, found, pages);

const one = value('--flow');
if (argv.includes('--json')) console.log(JSON.stringify(one ? rows.find((r) => slug(r.name) === slug(one)) ?? null : rows));
else if (one) {
  const r = rows.find((x) => slug(x.name) === slug(one));
  console.log(r ? flowDetail(r) : `anatomy: no flow "${one}"; the flows: ${rows.map((x) => x.name).join(', ')}`);
  if (!r) process.exitCode = 1;
  // --page: the skeleton, only where no page is yet (a page is the owner's doc: never written over)
  else if (argv.includes('--page')) {
    const page = join(pagesDir, `${slug(r.name)}.md`);
    if (existsSync(page)) console.log(`anatomy: ${relative(root, page).replace(/\\/g, '/')} is there already; it is never written over`);
    else { mkdirSync(pagesDir, { recursive: true }); writeFileSync(page, pageSkeleton(r, new Date().toISOString().slice(0, 10))); console.log(`anatomy: wrote the skeleton ${relative(root, page).replace(/\\/g, '/')}: fill in where it starts, the jobs in order with their homes, and the end state`); }
  }
} else console.log(anatomyTable(rows));
