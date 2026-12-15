// Worked property + metamorphic example (workflow/guides/TESTING.md, *Properties and metamorphic checks*).
// Kept outside normal test discovery by the .example.ts suffix, with zero static imports of absent packages.
//
// Exercise: compute length along a sequence of points in a 2D plane.
//   - Reversing an undirected geometric path preserves length within floating-point tolerance (1e-9).
//     (Note: a directed route planner with one-way streets or elevation need NOT be symmetric.)
//   - A known 3-4-5 right triangle catches trivial bugs like an always-zero implementation.
//
// When fast-check is installed (after stack/licence approval per workflow/guides/LICENCES.md),
// this file uses it automatically; otherwise it runs representative boundary rows + a bounded
// seeded generator and states what remains untested.
// Equivalent recipes for Python (Hypothesis), Rust (proptest), and Go (native fuzz):
// see tests/property-recipes.md.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** Euclidean length along a sequence of points in a plane. */
export function pathLength(points: readonly Point[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i - 1].x;
    const dy = points[i].y - points[i - 1].y;
    total += Math.hypot(dx, dy);
  }
  return total;
}

/** Documented tolerance for summing bounded IEEE-754 segment lengths (up to 25 segments in [-1e4, 1e4]). */
export const REVERSAL_TOLERANCE = 1e-9;

/** Deterministic PRNG (mulberry32) so any generated failure can be replayed offline from its seed. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Generate a bounded path of finite coordinates, including repeated points. */
export function generatePath(rand: () => number, maxPoints = 25, bound = 10_000): Point[] {
  const len = Math.floor(rand() * (maxPoints + 1));
  const pts: Point[] = [];
  for (let i = 0; i < len; i++) {
    if (i > 0 && rand() < 0.15) {
      pts.push({ ...pts[i - 1] }); // repeated point
    } else {
      const x = Math.round((rand() * 2 - 1) * bound * 100) / 100;
      const y = Math.round((rand() * 2 - 1) * bound * 100) / 100;
      pts.push({ x, y });
    }
  }
  return pts;
}

/** Known 3-4-5 right triangle check (catches trivial bugs such as always returning zero). */
export function checkKnownAnswer(fn: (points: readonly Point[]) => number): void {
  const got = fn([
    { x: 0, y: 0 },
    { x: 3, y: 4 },
  ]);
  if (!Number.isFinite(got) || Math.abs(got - 5) > REVERSAL_TOLERANCE) {
    throw new Error(`Known 3-4-5 distance failed: got ${got}, expected 5`);
  }
}

function withinTolerance(a: number, b: number, tolerance: number): boolean {
  return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tolerance;
}

/**
 * Check reversal invariance for a candidate pathLength implementation.
 * Uses fast-check if installed, otherwise runs bounded seeded examples + explicit boundary rows.
 * Throws with counterexample and replay seed on failure.
 */
export async function checkReversalInvariant(
  fn: (points: readonly Point[]) => number,
  { seed = 20261215, numRuns = 150, tolerance = REVERSAL_TOLERANCE, forceFallback = false } = {},
): Promise<{ runner: 'fast-check' | 'seeded-fallback'; runs: number; seed: number }> {
  // Explicit boundary rows always run first (empty, single point, repeated points, negative coords)
  const boundaries: readonly Point[][] = [
    [],
    [{ x: 0, y: 0 }],
    [
      { x: 1, y: 2 },
      { x: 1, y: 2 },
    ],
    [
      { x: -100, y: 50 },
      { x: 25, y: -75 },
      { x: 25, y: -75 },
      { x: 0, y: 0 },
    ],
  ];
  for (const pts of boundaries) {
    const forward = fn(pts);
    const backward = fn([...pts].reverse());
    if (!withinTolerance(forward, backward, tolerance)) {
      throw new Error(`Reversal boundary failed: forward=${forward}, backward=${backward}, points=${JSON.stringify(pts)}`);
    }
  }

  // Optional fast-check (dynamic specifier keeps default installs free of absent imports)
  if (!forceFallback) {
    const pkg = 'fast-check';
    try {
      const fc = (await import(pkg)) as {
        assert: (prop: unknown, opts: { numRuns: number; seed: number }) => void;
        property: (...args: unknown[]) => unknown;
        array: (arb: unknown, opts: { minLength: number; maxLength: number }) => unknown;
        record: (spec: Record<string, unknown>) => unknown;
        double: (opts: { min: number; max: number; noNaN: boolean; noDefaultInfinity: boolean }) => unknown;
      };
      const coord = fc.double({ min: -10_000, max: 10_000, noNaN: true, noDefaultInfinity: true });
      const pathArb = fc.array(fc.record({ x: coord, y: coord }), { minLength: 0, maxLength: 25 });
      fc.assert(
        fc.property(pathArb, (pts: Point[]) => {
          const forward = fn(pts);
          const backward = fn([...pts].reverse());
          return withinTolerance(forward, backward, tolerance);
        }),
        { numRuns, seed },
      );
      return { runner: 'fast-check', runs: numRuns, seed };
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code !== 'ERR_MODULE_NOT_FOUND' && code !== 'MODULE_NOT_FOUND') throw err;
    }
  }

  // Fallback when fast-check is not installed: bounded seeded generator with replay seed
  const rand = mulberry32(seed);
  for (let run = 0; run < numRuns; run++) {
    const pts = generatePath(rand);
    const forward = fn(pts);
    const backward = fn([...pts].reverse());
    if (!withinTolerance(forward, backward, tolerance)) {
      throw new Error(
        `Reversal property failed (seed=${seed}, run=${run}): forward=${forward}, backward=${backward}, points=${JSON.stringify(pts)}`,
      );
    }
  }
  return { runner: 'seeded-fallback', runs: numRuns, seed };
}

describe('pathLength (property + known answer example)', () => {
  it('measures a known 3-4-5 right triangle as 5', () => {
    checkKnownAnswer(pathLength);
  });

  it('preserves length when an undirected geometric path is reversed', async () => {
    const result = await checkReversalInvariant(pathLength);
    assert.ok(result.runs > 0);
  });
});
