// The picture of one change, for the owner to judge before it is built and to check after (lib/picture.mjs): the app's main
// parts, what the change touches marked, the links between them, and the facts under it in plain words. Written beside the
// spec (workflow/specs/<topic>.picture.md, ignored by git like the spec) in the main folder, and shown by the docs portal.
//   npm run picture -- <topic>                  from the spec's "Files that change" (and its "Extends:" line)
//   npm run picture -- <topic> --files a,b      a plan with no spec: the files it will change or add
//   npm run picture -- <topic> --built          in the session folder: the change as it is (new links, links the rules forbid)
// It prints the picture as one line ("line: Screens → [Route building: ways up] → Saved data", for the chat), the portal link
// and the facts; the page itself is workflow/specs/<topic>.picture.md (or .built.md).
import './lib/nowindow.mjs'; // no console window per child process on Windows (lib/nowindow.mjs): first, before anything starts one
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildGraph, projectAliases } from './lib/graph.mjs';
import { findViolations } from './lib/boundaries.mjs';
import { doorRules } from './lib/seams.mjs';
import { resolvePath, specFiles } from './lib/claims.mjs';
import { extendsLineOf } from './lib/extends.mjs';
import { appPage, appPicture, changePicture, extendsOf, flowSteps, names, partOf, picturePage, stepOf } from './lib/picture.mjs';
import { codeTest } from './lib/lang.mjs';
import { globToRegExp, matchesAny } from './lib/glob.mjs';
import { MAIN } from './lib/branch.mjs';

// core.quotePath off: a name with an accent comes back as written, not quoted
const git = (...a) => { try { return execFileSync('git', ['-c', 'core.quotePath=false', ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 << 20 }).trim(); } catch { return ''; } };
const root = git('rev-parse', '--show-toplevel') || process.cwd();
process.chdir(root);
const main = resolve(git('worktree', 'list', '--porcelain').split('\n')[0].replace(/^worktree /, '').trim() || root);
const args = process.argv.slice(2);
const topic = args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--files');
const built = args.includes('--built');
const whole = args.includes('--app');
if (!whole && (!topic || !/^[\w.-]+$/.test(topic))) { console.log('usage: npm run picture -- <topic> [--files a,b] [--built]   or   npm run picture -- --app [--print]'); process.exit(1); }
const config = JSON.parse(readFileSync('workflow/config.json', 'utf8'));
const read = (f) => (existsSync(f) ? readFileSync(f, 'utf8') : null);

// the app's code: what the gate reads, less the kit's own machinery and the tests
const isTest = config.tests ? (f) => globToRegExp(config.tests).test(f) : () => false;
const isCode = codeTest(config);
const app = (f) => isCode(f) && !isTest(f) && !f.startsWith('workflow/') && !/(^|\/)tests?\//.test(f);
const tracked = git('ls-files', '--cached', '--others', '--exclude-standard').split('\n').filter((f) => f && existsSync(f));
const codeFiles = tracked.filter((f) => (config.roots ?? ['src']).some((r) => f.startsWith(r + '/')) && !matchesAny(f, config.skipFiles ?? []) && app(f));
const aliases = projectAliases(config.apps, read);
const graph = buildGraph(new Map(codeFiles.map((f) => [f, readFileSync(f, 'utf8')])), tracked.filter((f) => !isCode(f)), { aliases });
// a file of the app's own: code the gate reads, or another file (styles, a page, data) in a part that holds some
const codeParts = new Set(codeFiles.map(partOf));
const inApp = (f) => (isCode(f) ? (config.roots ?? ['src']).some((r) => f.startsWith(r + '/')) && !matchesAny(f, config.skipFiles ?? []) && app(f) : codeParts.has(partOf(f)) && !isTest(f) && !/(^|\/)tests?\//.test(f));

// the whole app (the portal's "How the app is built"): its parts, the kinds it has several of, its rules, what changed most
if (whole) {
  const seams = (config.seams ?? []).map((s) => ({ name: s.name, kinds: s.values ?? [], part: s.interface ? partOf(s.interface) : undefined }));
  const rules = (config.boundaries ?? []).map((b) => ({ name: b.name, why: b.why }));
  const code = new Set(codeFiles), counts = new Map();
  for (const f of git('log', '--since=90.days', '--format=', '--name-only').split('\n')) if (code.has(f)) counts.set(f, (counts.get(f) ?? 0) + 1);
  const hot = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 3).filter(([, n]) => n >= 3).map(([file, changes]) => ({ file, changes }));
  const wrong = findViolations(graph, [...(config.boundaries ?? []), ...doorRules(config.seams, { tests: config.tests })]).filter((v) => code.has(v.file) && code.has(v.target));
  const page = appPage(appPicture({ files: codeFiles, imports: graph.imports, seams, rules, wrong, hot, names: config.parts ?? {} }));
  if (args.includes('--print')) { process.stdout.write(page); process.exit(0); }
  const port = config.portal?.port ?? (config.session?.mainPort ?? 8787) - 1;
  console.log('picture: http://127.0.0.1:' + port + '/app (npm run portal starts the portal when it is not running)');
  process.exit(0);
}

const spec = read(join(root, 'workflow/specs', topic + '.md')) ?? read(join(main, 'workflow/specs', topic + '.md'));
let changed = [], fresh = [], links = [], wrong = [], others = [], gone = [];
let isNew = (f) => !existsSync(f), wasDeleted = new Set();
const diffstat = new Map();
let imports = graph.imports;
if (built) {
  const base = git('merge-base', MAIN, 'HEAD');
  if (!base) { console.log('picture: no ' + MAIN + ' to compare with: run --built in the session folder'); process.exit(1); }
  const status = git('diff', '--name-status', '--no-renames', base).split('\n').filter(Boolean).map((l) => l.split('\t'));
  const added = new Set([...status.filter(([s]) => s === 'A').map(([, f]) => f), ...git('ls-files', '--others', '--exclude-standard').split('\n').filter(Boolean)]);
  const all = [...new Set([...status.filter(([s]) => s !== 'D').map(([, f]) => f), ...added])];
  const touched = all.filter(inApp);
  others = all.filter((f) => !inApp(f));
  isNew = (f) => added.has(f);
  // a file the change deletes counts as changed: a clean-up still changes its part
  const deleted = status.filter(([s]) => s === 'D').map(([, f]) => f);
  gone = deleted.filter(inApp);
  others.push(...deleted.filter((f) => !inApp(f)));
  wasDeleted = new Set(deleted);
  fresh = touched.filter((f) => added.has(f));
  changed = touched.filter((f) => !added.has(f));
  for (const l of git('diff', '--numstat', base).split('\n').filter(Boolean)) { const [a, d, f] = l.split('\t'); diffstat.set(f, '+' + a + ' -' + d); }
  // the imports as they were: the changed files as on main, the new files left out; what the change adds is the difference
  const was = buildGraph(new Map(changed.filter(isCode).map((f) => [f, git('show', base + ':' + f)])), [...graph.known], { aliases });
  imports = new Map([...graph.imports].filter(([f]) => !added.has(f)).map(([f, tos]) => [f, changed.includes(f) ? was.imports.get(f) ?? [] : tos]));
  for (const f of touched) for (const to of graph.imports.get(f) ?? []) if (!(imports.get(f) ?? []).includes(to)) links.push({ from: f, to });
  const baseline = (() => { try { return JSON.parse(read(config.baseline ?? 'workflow/tools/baseline.json') ?? '{}').boundaries ?? []; } catch { return []; } })();
  wrong = findViolations(graph, [...(config.boundaries ?? []), ...doorRules(config.seams, { tests: config.tests })]).filter((v) => touched.includes(v.file) && !baseline.includes(v.key) && codeFiles.includes(v.target));
} else {
  const named = args.includes('--files') ? (args[args.indexOf('--files') + 1] ?? '').split(',').map((f) => f.trim()).filter(Boolean) : specFiles(spec ?? '');
  if (!named.length) { console.log('picture: no files to draw: the spec ' + topic + ' names none under "Files that change" (or give --files a,b)'); process.exit(1); }
  // a short path (`climb/route-up.ts`) to the file it names; a new one to the folder that ends the same way
  const all = new Set(tracked);
  const dirs = [...new Set(tracked.map((f) => f.slice(0, f.lastIndexOf('/'))))];
  const tops = new Set(tracked.map((f) => f.split('/')[0]));
  const full = (p) => { if (tops.has(p.split('/')[0])) return [p]; const hit = resolvePath(p, all); if (hit.length !== 1 || hit[0] !== p || existsSync(p) || !p.includes('/')) return hit; const dir = p.slice(0, p.lastIndexOf('/')); const at = dirs.filter((d) => d.endsWith('/' + dir)); return at.length === 1 ? [at[0] + p.slice(dir.length)] : [p]; };
  const paths = named.flatMap(full);
  const code = paths.filter(inApp);
  others = paths.filter((f) => !code.includes(f));
  changed = code.filter((f) => existsSync(f));
  fresh = code.filter((f) => !existsSync(f));
}

// the kind of thing it builds on, from the spec's Extends line and the seams in the config
const ext = extendsOf(extendsLineOf(spec ?? ''));
const seamCfg = ext && (config.seams ?? []).find((s) => s.name === ext.seam);
const seam = ext ? { name: ext.seam, kinds: seamCfg?.values ?? [], kind: ext.kind, fresh: ext.fresh, part: seamCfg?.interface ? partOf(seamCfg.interface) : undefined, home: seamCfg?.interface } : null;

// the flow the change lands in, from its page (docs/anatomy/<flow>.md): the one the spec's Flow: line names, else the one whose
// steps live in most of the touched files; its steps are drawn with the changed ones marked
const pages = (() => { try { return readdirSync('docs/anatomy').filter((f) => f.endsWith('.md') && f !== 'README.md'); } catch { return []; } })()
  .map((f) => ({ slug: f.slice(0, -3), ...flowSteps(read(join('docs/anatomy', f))) }))
  // the part a flow lives in: the one holding most of the files its page names
  .map((p) => { const by = new Map(); for (const f of codeFiles) if (p.jobs.some((j) => j.homes.some((h) => names(f, h)))) by.set(partOf(f), (by.get(partOf(f)) ?? 0) + 1); return { ...p, part: [...by].sort((a, b) => b[1] - a[1])[0]?.[0] }; });
const flowLineText = (/^Flow:\s*(.+)$/im.exec(spec ?? '')?.[1] ?? '').toLowerCase();
const score = (p) => [...changed, ...fresh].filter((f) => (!p.part || partOf(f) === p.part) && stepOf(p.jobs, f, fresh.includes(f)) >= 0).length;
// a name counts as a whole word: "climb" is not named by "hill-climb"; of several named, the longest
const says = (name) => !!name && new RegExp('(^|[^\\w-])' + name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\w-])').test(flowLineText);
const scored = pages.map((p) => ({ p, n: score(p), named: [p.slug, p.slug.replace(/-/g, ' '), p.title].filter(says).sort((a, b) => b.length - a.length)[0]?.length ?? 0 })).filter((s) => s.n);
const flow = ([...scored].filter((s) => s.named).sort((a, b) => b.named - a.named)[0] ?? scored.sort((a, b) => b.n - a.n)[0])?.p ?? null;

// the touched files that are costly to change: changed often lately, or near their size limit
const counts = new Map();
if (changed.length) for (const f of git('log', '--since=90.days', '--format=', '--name-only', '--', ...changed).split('\n').filter(Boolean)) counts.set(f, (counts.get(f) ?? 0) + 1);
const max = config.size?.maxLines;
const hot = changed.map((f) => {
  const lines = (read(f) ?? '').split('\n').length;
  const limit = max && matchesAny(f, config.size?.include ?? []) ? max : 0;
  return { file: f, changes: counts.get(f) ?? 0, lines, max: limit };
}).filter((h) => h.changes >= 6 || (h.max && h.lines >= h.max * 0.8)).map((h) => ({ ...h, changes: h.changes >= 6 ? h.changes : 0, lines: h.max && h.lines >= h.max * 0.8 ? h.lines : 0 }));

// a broken rule says why it is there (its "why" in the config), and the parts go by the project's own names ("parts")
const whyOf = new Map((config.boundaries ?? []).map((b) => [b.name, b.why]));
const pic = changePicture({ files: codeFiles, imports, changed, fresh, links, wrong: wrong.map((v) => ({ ...v, why: whyOf.get(v.rule) })), seam, hot, names: config.parts ?? {}, others, gone, flow });
const page = picturePage({ topic, built, mermaid: pic.mermaid, inside: pic.inside, facts: pic.facts, files: [...changed.map((path) => ({ path })), ...fresh.map((path) => ({ path, fresh: true })), ...gone.map((path) => ({ path, gone: true })), ...others.map((path) => (wasDeleted.has(path) ? { path, gone: true } : { path, fresh: isNew(path) }))], diffstat });
const out = join(main, 'workflow/specs', topic + (built ? '.built.md' : '.picture.md'));
mkdirSync(join(main, 'workflow/specs'), { recursive: true });
writeFileSync(out, page);
const port = config.portal?.port ?? (config.session?.mainPort ?? 8787) - 1;
// the picture in one line first: the plan and the hand-over show it in the chat as it is
if (pic.line) console.log('line: ' + pic.line);
console.log('picture: http://127.0.0.1:' + port + '/change/' + topic + (built ? '/built' : '') + ' (npm run portal starts the portal when it is not running)');
for (const f of pic.facts) console.log('  ' + f);
