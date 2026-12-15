# Property and metamorphic testing recipes

Same exercise across every language preset in `starter/lang.json`:
compute the Euclidean length along a sequence of 2D points, check **reversal invariance** within a documented floating-point tolerance (`1e-9`) over bounded finite coordinates (including repeated points), and pair it with a **known 3–4–5 distance** so an always-zero implementation fails.

> Note: Never infer symmetry from a filename. A directed route planner (one-way streets, elevation) need not be symmetric.

Always bound normal runs by example count and input size, keep them offline and reproducible, and follow `workflow/guides/LICENCES.md` before adding any optional generator package. Without a generator, use representative boundary rows and state what remains untested.

---

## TypeScript (`fast-check`)

See `tests/property.example.ts` (runnable with or without `fast-check` installed). With `fast-check` installed:

```ts
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fc from 'fast-check';
import { pathLength, REVERSAL_TOLERANCE } from './property.example.ts';

describe('pathLength', () => {
  it('measures a 3-4-5 segment as 5', () => {
    assert.equal(pathLength([{ x: 0, y: 0 }, { x: 3, y: 4 }]), 5);
  });

  it('preserves length when reversed', () => {
    const coord = fc.double({ min: -1e4, max: 1e4, noNaN: true, noDefaultInfinity: true });
    const path = fc.array(fc.record({ x: coord, y: coord }), { minLength: 0, maxLength: 25 });
    fc.assert(
      fc.property(path, (pts) => Math.abs(pathLength(pts) - pathLength([...pts].reverse())) <= REVERSAL_TOLERANCE),
      { numRuns: 150 },
    );
  });
});
```

Replay a reported failure by passing `{ seed: <reportedSeed>, path: "<reportedPath>" }` to `fc.assert`.

---

## Python (`hypothesis`)

Add `hypothesis` to dev dependencies (after approval) and run with `uv run pytest -q`:

```python
import math
from hypothesis import given, settings, strategies as st

TOLERANCE = 1e-9

def path_length(points: list[tuple[float, float]]) -> float:
    return sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(points, points[1:]))

def test_known_3_4_5_distance():
    assert path_length([(0.0, 0.0), (3.0, 4.0)]) == 5.0

coord = st.floats(min_value=-1e4, max_value=1e4, allow_nan=False, allow_infinity=False)

@settings(max_examples=150, deadline=None)
@given(st.lists(st.tuples(coord, coord), min_size=0, max_size=25))
def test_reversal_preserves_length(points: list[tuple[float, float]]):
    assert abs(path_length(points) - path_length(list(reversed(points)))) <= TOLERANCE
```

Hypothesis prints the minimized falsifying example and `@reproduce_failure(...)` decorator on failure.

---

## Rust (`proptest`)

Add `proptest` under `[dev-dependencies]` (after approval) and run with `cargo test`:

```rust
use proptest::prelude::*;

const TOLERANCE: f64 = 1e-9;

fn path_length(points: &[(f64, f64)]) -> f64 {
    points.windows(2).map(|w| (w[1].0 - w[0].0).hypot(w[1].1 - w[0].1)).sum()
}

#[test]
fn known_3_4_5_distance() {
    assert_eq!(path_length(&[(0.0, 0.0), (3.0, 4.0)]), 5.0);
}

proptest! {
    #![proptest_config(ProptestConfig::with_cases(150))]
    #[test]
    fn reversal_preserves_length(
        points in prop::collection::vec((-1e4f64..=1e4f64, -1e4f64..=1e4f64), 0..=25)
    ) {
        let mut rev = points.clone();
        rev.reverse();
        prop_assert!((path_length(&points) - path_length(&rev)).abs() <= TOLERANCE);
    }
}
```

Proptest prints the minimal failing input and persists seeds in `proptest-regressions/` when configured; keep only distinct boundary regressions.

---

## Go (native `testing.F` seed runs vs timed fuzzing)

Go includes fuzzing in the standard toolchain—no extra package needed.
- **Ordinary CI / gate run (`go test ./...`)**: executes only the **seed corpus** (`f.Add(...)` and `testdata/fuzz/`), fast and deterministic.
- **Timed fuzz session (`go test -fuzz=FuzzPathLengthReversal -fuzztime=10s ./path/to/package`)**: targets a single package and generates new inputs for a bounded duration; opt-in, never in normal `npm test`.

```go
package path

import (
	"math"
	"testing"
)

type Point struct{ X, Y float64 }

func PathLength(pts []Point) float64 {
	total := 0.0
	for i := 1; i < len(pts); i++ {
		total += math.Hypot(pts[i].X-pts[i-1].X, pts[i].Y-pts[i-1].Y)
	}
	return total
}

func TestKnown345(t *testing.T) {
	if got := PathLength([]Point{{0, 0}, {3, 4}}); got != 5 {
		t.Fatalf("got %v, want 5", got)
	}
}

func FuzzPathLengthReversal(f *testing.F) {
	f.Add(0.0, 0.0, 3.0, 4.0, 3.0, 4.0) // includes repeated point
	f.Fuzz(func(t *testing.T, x1, y1, x2, y2, x3, y3 float64) {
		for _, v := range []float64{x1, y1, x2, y2, x3, y3} {
			if math.IsNaN(v) || math.IsInf(v, 0) || math.Abs(v) > 1e4 {
				return
			}
		}
		pts := []Point{{x1, y1}, {x2, y2}, {x3, y3}}
		rev := []Point{{x3, y3}, {x2, y2}, {x1, y1}}
		fwd, bwd := PathLength(pts), PathLength(rev)
		if math.IsNaN(fwd) || math.IsInf(fwd, 0) || math.IsNaN(bwd) || math.IsInf(bwd, 0) || math.Abs(fwd-bwd) > 1e-9 {
			t.Fatalf("reversal changed length for %v (fwd=%v bwd=%v)", pts, fwd, bwd)
		}
	})
}
```
