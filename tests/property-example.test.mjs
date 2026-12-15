import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  checkKnownAnswer,
  checkReversalInvariant,
  pathLength,
} from '../modules/testing/starter/tests/property.example.ts';

describe('property testing worked example (Card 3)', () => {
  it('passes for the correct pathLength implementation without optional libraries', async () => {
    assert.equal(pathLength([{ x: 0, y: 0 }, { x: 3, y: 4 }]), 5);
    const res = await checkReversalInvariant(pathLength, { seed: 42, numRuns: 50, forceFallback: true });
    assert.equal(res.runner, 'seeded-fallback');
    assert.equal(res.seed, 42);
    assert.equal(res.runs, 50);
  });

  it('fails the property on an asymmetric length bug and replays identically with the same seed', async () => {
    const asymmetric = (pts) => {
      let total = 0;
      for (let i = 1; i < pts.length; i++) {
        const dx = pts[i].x - pts[i - 1].x;
        const dy = pts[i].y - pts[i - 1].y;
        // Planted bug: adds an asymmetric directional penalty when moving right
        total += Math.hypot(dx, dy) + (dx > 0 ? 1 : 0);
      }
      return total;
    };

    let firstErr;
    await assert.rejects(
      async () => { await checkReversalInvariant(asymmetric, { seed: 1337, numRuns: 50, forceFallback: true }); },
      (err) => { firstErr = err.message; return /Reversal/.test(err.message); },
    );

    // Replaying with the same seed reproduces the exact same failure message
    await assert.rejects(
      async () => { await checkReversalInvariant(asymmetric, { seed: 1337, numRuns: 50, forceFallback: true }); },
      (err) => err.message === firstErr,
    );

    // A different seed generates a different counterexample (compare generated points, not the seed label)
    let otherErr;
    await assert.rejects(
      async () => { await checkReversalInvariant(asymmetric, { seed: 2026, numRuns: 50, forceFallback: true }); },
      (err) => { otherErr = err.message; return /Reversal/.test(err.message); },
    );
    const pointsOf = (msg) => /points=(\[.*\])/.exec(msg)?.[1] ?? msg;
    assert.notEqual(pointsOf(otherErr), pointsOf(firstErr));
  });

  it('catches an always-zero implementation with the known 3-4-5 answer and rejects NaN outputs', async () => {
    const alwaysZero = () => 0;
    // Always-zero satisfies reversal symmetry (0 === 0), proving why the known answer is required
    await checkReversalInvariant(alwaysZero, { seed: 42, numRuns: 20 });
    assert.throws(() => checkKnownAnswer(alwaysZero), /Known 3-4-5 distance failed/);

    const nanOnThree = (pts) => (pts.length >= 3 ? Number.NaN : pathLength(pts));
    await assert.rejects(
      async () => { await checkReversalInvariant(nanOnThree, { seed: 42, numRuns: 20 }); },
      /Reversal/,
    );
  });
});
