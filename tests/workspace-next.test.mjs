// Unified parent + linked child board (--next), cross-repo graph/today/boardText, chat target routing,
// and tool-agnostic session.launcher (no hardcoded orchestrator).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cardGraph, cardTag, freshlyUnlocked } from '../payload/workflow/tools/lib/cardgraph.mjs';
import { rankCards } from '../payload/workflow/tools/lib/rank.mjs';
import { afterWords, today, todayLines } from '../payload/workflow/tools/lib/today.mjs';
import { boardColumns, boardText } from '../payload/workflow/tools/lib/boardtext.mjs';
import { resolveChatTargets } from '../payload/workflow/tools/lib/workspace.mjs';
import { expandTemplate, hasLauncher, runCustomLauncher } from '../payload/workflow/tools/lib/launcher.mjs';

describe('unified parent + child board graph, scheduling, and figure', () => {
  const cards = [
    { number: 5, rawNumber: 5, repo: 'me/trailsmith', alias: null, title: 'Open parent #5 (must not block route#12)', state: 'open', column: 'Backlog', labels: ['feature', 'value: low', 'effort: medium'], body: '' },
    { number: 7, rawNumber: 7, repo: 'me/trailsmith', alias: null, title: 'Parent card #7 (same number as child)', state: 'open', column: 'Backlog', labels: ['feature', 'value: low', 'effort: small'], body: 'Touches: src/index.ts' },
    { number: 980, rawNumber: 980, repo: 'me/trailsmith', alias: null, title: 'Places found on the device', state: 'open', column: 'Backlog', labels: ['feature', 'value: high', 'effort: medium'], body: 'Depends on: me/place-engine#7\nTouches: src/places/index.ts' },
    { number: 1039, rawNumber: 1039, repo: 'me/trailsmith', alias: null, title: 'Incremental map build', state: 'open', column: 'Ready', labels: ['feature', 'value: high', 'effort: small'], body: 'Touches: src/index.ts' },
    { number: 'place#7', rawNumber: 7, repo: 'me/place-engine', alias: 'place', title: 'Export compact place files', state: 'open', column: 'Ready', labels: ['feature', 'value: high', 'effort: small'], body: 'Touches: src/index.ts' },
    { number: 'route#12', rawNumber: 12, repo: 'me/route-engine', alias: 'route', title: 'Loop router core', state: 'open', column: 'Backlog', labels: ['feature', 'value: medium', 'effort: small'], body: 'Depends on: #5\nTouches: src/index.ts' },
    { number: 'route#5', rawNumber: 5, repo: 'me/route-engine', alias: 'route', title: 'Graph loader', state: 'closed', column: 'Done', labels: ['feature'], body: '' },
  ];

  it('resolves cross-repo dependencies without colliding parent #7/#5 and child cards', () => {
    const g = cardGraph(cards);
    assert.deepEqual(g.waitsFor.get(980), ['place#7']);
    assert.equal(g.unlocks.get('place#7'), 1);
    assert.equal(g.unlocks.get(7), 0);
    assert.equal(g.elsewhere.has(980), false);
    // route#12 depends on #5; parent #5 is OPEN while route#5 is CLOSED -> must resolve to route#5 (not blocked!)
    assert.deepEqual(g.waitsFor.get('route#12'), []);
    assert.equal(cardTag(1039), '#1039');
    assert.equal(cardTag('place#7'), 'place#7');

    // freshlyUnlocked does not duplicate a closed linked dependency that is also present in closedElsewhere
    const now = Date.parse('2026-12-15T12:00:00Z');
    const unlocked = freshlyUnlocked([
      { number: 980, repo: 'me/trailsmith', alias: null, title: 'Places', state: 'open', column: 'Backlog', body: 'Depends on: me/place-engine#7', closedElsewhere: { 'me/place-engine#7': '2026-12-15T10:00:00Z' } },
      { number: 'place#7', repo: 'me/place-engine', alias: 'place', title: 'Export', state: 'closed', column: 'Done', closedAt: '2026-12-15T10:00:00Z', body: '' },
    ], { now });
    assert.equal(unlocked.length, 1);
    assert.deepEqual(unlocked[0].by, ['place#7']);

    // afterWords strips area: cleanly without leaving a double space
    assert.equal(afterWords({ card: 1039, by: 190, place: 'area: Routing', running: true }), '#1039 after #190 (in progress), both change Routing');
    assert.equal(afterWords({ card: 'place#7', by: 'place#2', place: 'place:area: Routing', running: false }), 'place#7 after place#2, both change Routing');
  });

  it('schedules parent and child cards side by side without false path clashes or cross-repo combining', () => {
    const ranked = rankCards(cards, { columns: ['Backlog', 'Ready'] });
    // place#7 unlocks #980 so it ranks at the top
    assert.equal(ranked[0].number, 'place#7');
    const plan = today(ranked, { all: cards, limit: 2 });
    // place#7 (src/index.ts in place) does NOT clash or combine with parent's src/index.ts; parent's small cards #1039 + #7 combine in Session 2
    assert.deepEqual(plan.sessions, [['place#7'], [1039, 7]]);
    const lines = todayLines(plan);
    assert.match(lines[0], /\/work place#7 1039 7/);

    const cols = boardColumns({ ranked, all: cards, plan, goal: [980, 1039, 'place#7'], types: ['feature'], repo: 'me/trailsmith' });
    assert.ok(cols);
    assert.equal(cols.columns[1].groups[0].title, 'Session 1 (place)');
    assert.equal(cols.columns[1].groups[0].command, '/work place#7');
    assert.equal(cols.columns[1].groups[1].title, 'Session 2');
    assert.equal(cols.columns[1].groups[1].command, '/work 1039 7');
    assert.equal(cols.cards['place#7'].url, 'https://github.com/me/place-engine/issues/7');
    assert.equal(cols.cards[980].why, 'Needs place#7 first');

    const rendered = boardText({ ...cols, goal: 'Routing engines' });
    assert.ok(rendered.some((l) => l.includes('place#7')));
    assert.ok(rendered.some((l) => l.includes('Needs place#7 first')));
    for (const line of rendered) assert.ok(line.length <= 100, `line wider than 100: ${line}`);
  });
});

describe('resolveChatTargets and tool-agnostic launcher', () => {
  const repos = [
    { alias: 'place', path: '../place-engine', absPath: '/ws/place-engine', repo: 'me/place-engine', pkgName: null },
    { alias: 'route', path: '../route-engine', absPath: '/ws/route-engine', repo: 'me/route-engine', pkgName: null },
  ];

  it('routes parent, child, mixed /work, and explicit --repo targets', () => {
    assert.deepEqual(resolveChatTargets('/work 1039', '/ws/trailsmith', repos), [
      { dir: '/ws/trailsmith', alias: null, prompt: '/work 1039' },
    ]);
    assert.deepEqual(resolveChatTargets('/work route#12', '/ws/trailsmith', repos), [
      { dir: '/ws/route-engine', alias: 'route', prompt: '/work 12' },
    ]);
    assert.deepEqual(resolveChatTargets('/work 1039 place#7 route#12', '/ws/trailsmith', repos), [
      { dir: '/ws/trailsmith', alias: null, prompt: '/work 1039' },
      { dir: '/ws/place-engine', alias: 'place', prompt: '/work 7' },
      { dir: '/ws/route-engine', alias: 'route', prompt: '/work 12' },
    ]);
    assert.deepEqual(resolveChatTargets('/work place#7', '/ws/trailsmith', repos, 'place'), [
      { dir: '/ws/place-engine', alias: 'place', prompt: '/work 7' },
    ]);
    // Full owner/repo refs and non-/work commands also route cleanly
    assert.deepEqual(resolveChatTargets('/work me/route-engine#12', '/ws/trailsmith', repos), [
      { dir: '/ws/route-engine', alias: 'route', prompt: '/work 12' },
    ]);
    assert.deepEqual(resolveChatTargets('/build route#12', '/ws/trailsmith', repos), [
      { dir: '/ws/route-engine', alias: 'route', prompt: '/build 12' },
    ]);
  });

  it('runs any configured session.launcher template without hardcoding an orchestrator or double-expanding', () => {
    assert.equal(hasLauncher({ orchestrator: 'none' }), false);
    assert.equal(hasLauncher({ orchestrator: 'orca' }), true);
    assert.equal(hasLauncher({ orchestrator: 'none', launcher: { command: 'my-tool', args: ['{dir}'] } }), true);
    assert.equal(expandTemplate('open {dir} --prompt {prompt} --repo {repo}', { dir: '/ws/route', prompt: 'Explain {model}', model: 'gpt-5', repo: 'route' }), 'open /ws/route --prompt Explain {model} --repo route');

    let seen = null;
    const res = runCustomLauncher(
      { command: 'tmux-wrapper', args: ['new', '-c', '{dir}', '--', '{agent}', '{prompt}'] },
      { dir: '/ws/route-engine', mainDir: '/ws/trailsmith', agent: 'claude', prompt: '/work 12', repo: 'route' },
      (cmd, args, opts) => { seen = { cmd, args, opts }; return { status: 0, stdout: 'ok', stderr: '' }; },
    );
    assert.equal(res.started, true);
    assert.equal(res.via, 'tmux-wrapper');
    assert.deepEqual(seen.cmd, 'tmux-wrapper');
    assert.deepEqual(seen.args, ['new', '-c', '/ws/route-engine', '--', 'claude', '/work 12']);
    assert.equal(seen.opts.cwd, '/ws/route-engine');
  });
});
