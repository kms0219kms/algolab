# Benchmark methodology

## Goals and non-goals

- Measure real execution time of the plain sort implementations on identical, reproducible input.
- Report deterministic operation counts from separate instrumented runs.
- Show variability honestly and flag measurements that are too short to trust.
- **Non-goal:** proving asymptotic complexity. Measurements cover a finite range of n on one machine; they can be
  *consistent with* a growth rate, never a proof. Theoretical complexity is shown separately and never substituted for
  measurements.

## Dataset generation (generator v1)

- PRNG: **Mulberry32** (`src/lib/random/prng.ts`): `state += 0x6D2B79F5; z = state; z = imul(z ^ z>>>15, z|1);
  z ^= z + imul(z ^ z>>>7, z|61); out = (z ^ z>>>14) >>> 0`. Reference: seed 42 → first output 2581720956
  (locked by a unit test).
- `nextInt(bound)` uses rejection sampling (no modulo bias).
- Per-dataset seed: `deriveSeed(seed, distributionCode, n)` (multiplicative mixing + MurmurHash3 fmix32). The dataset
  for a given n does not depend on which other sizes are in the experiment.
- Values are integers in [1, 1 000 000]. Rules per distribution:
  - `uniform`: `1 + nextInt(1e6)`
  - `sorted` / `reversed`: uniform values sorted ascending / descending
  - `nearlySorted`: sorted, then `max(1, floor(n/20))` swaps of `i = nextInt(n)` with `min(n-1, i + 1 + nextInt(10))`
  - `fewUnique`: `(1 + nextInt(8)) × 125 000`
  - `allEqual`: 500 000
- Fingerprints of v1 output are locked by a unit test. Any change requires bumping `DATASET_GENERATOR_VERSION`;
  shared experiments carry the version and unsupported versions are rejected, never reinterpreted.
- Every algorithm receives its own copy of the same dataset (per size; reused across repetitions).

## Procedure (per input size, ascending)

1. **Generate** the dataset in the worker (not timed). Compute an FNV-1a fingerprint.
2. **Order**: seeded shuffle of the algorithm list (`deriveSeed(seed, n, 0x0bde)`); rotated by one position each
   repetition to spread ordering effects (cache state, GC pressure, thermal drift).
3. **Count** (separate run, never timed): run the instrumented generator on a copy and accumulate counts; verify the
   output is sorted. Skipped above the counting limit (quadratic n > 5 000; n log n n > 200 000) — shown as “–”.
4. **Calibrate** (also serves as JIT warm-up): start with batch size k = 1; time a batch; while the batch lasts less than
   10 ms, grow k toward `k × 10 ms / elapsed` (at most ×8 per round, ≤ 12 rounds), bounded by `maxBatchSize` (1000)
   and memory (`k × n ≤ 2 000 000` elements).
5. **Warm-up**: `warmup` untimed batches per algorithm, interleaved.
6. **Measure** `repetitions` samples per algorithm. For each sample: copy the dataset into k pre-allocated buffers
   (not timed), then `t0 = performance.now()`, sort the k buffers back-to-back, `t1 = performance.now()`.
   Sample = `(t1 − t0) / k`. Output of the last buffer is verified once if counting was skipped.

Excluded from timing: dataset generation, cloning, instrumentation, worker messaging, progress updates,
serialization, React rendering, DOM updates, chart rendering, animation.

## Statistics

Per (algorithm, n) over the per-sort samples: count, mean, **median**, sample standard deviation (n − 1), min, max,
p25 / p75 (linear interpolation, Hyndman–Fan type 7, as in R / NumPy defaults), IQR, coefficient of variation.
The chart shows the median with p25–p75 error bars. Raw samples are kept in local history / JSON / CSV exports but
stripped from share URLs.

## Timer resolution and confidence

Browsers coarsen `performance.now()` (commonly 0.1 ms without cross-origin isolation, sometimes more; jitter may be
added). The engine estimates the resolution as the smallest positive difference between consecutive readings.
A row is **low confidence** when the median batch duration is below `max(1 ms, 20 × resolution)` — typically because
the batch size hit its memory or count cap.

## Operation-counting semantics

| Counter | Rule |
| --- | --- |
| comparisons | +1 per element-vs-element comparison, or element-vs-saved-value (insertion key, quick-sort pivot). Index/bounds checks are not counted. Quick sort's median-of-three counts its 3 comparisons. |
| swaps | +1 per exchange of two main-array slots. |
| writes | +1 per assignment into the **main** array; a swap adds 2. Merge sort's copies into the auxiliary buffer are **not** counted. Insertion sort skips the write when the key is already in place. |

Equivalence of instrumented and plain implementations is tested: identical sorted output and identical main-array
write counts (plain version run on a write-counting `Proxy`) for many inputs, including heavy duplicates.

The tables also show `comparisons / f(n)` with f(n) = n(n−1)/2 for quadratic algorithms and n·log₂n otherwise — an
empirical constant, not a proof.

## Workload limits

| Limit | Value |
| --- | --- |
| algorithms per experiment | ≤ 6 |
| input sizes per experiment | ≤ 12, each 1 … 1 000 000 |
| quadratic algorithms | n ≤ 20 000 |
| repetitions / warm-up | 1 … 50 / 0 … 10 |
| estimated work (abstract ops: Σ f(n)·(reps + warm-up + 1) + 12·f(n) for counting) | warn > 5×10⁸ (confirmation dialog), block > 6×10⁹ |
| visualization size | 4 … 128 |

Limits are enforced in the UI, re-checked inside the worker, and enforced on imported experiments by the schema.

## Sources of variability (also shown in the UI)

Hardware and thermal state, power-saving modes, browser engine and version, JIT tiering and deoptimization, garbage
collection, background tabs / processes, timer coarsening, memory layout and caches. Shared results from another
device are displayed separately and labelled; only re-running locally gives comparable numbers.
