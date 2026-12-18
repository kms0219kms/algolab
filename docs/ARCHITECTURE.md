# Architecture

AlgoLab is a static, client-only SPA. Every computation — sorting, visualization, benchmarking, serialization,
persistence — runs in the browser. The deployable artifact is the `dist/` folder.

## Layers

```
routes/ (TanStack file routes)          ← thin: params/search validation, page composition
features/ (React + Jotai)               ← laboratory, sharing, experiment-history, preferences
components/ (React)                     ← ui/ (shadcn Base UI), visualization/, benchmark/, experiment/, layout/, common/
lib/ (framework-free TypeScript)        ← random/, statistics/, benchmark/, serialization/, storage/, visualization/
algorithms/ (framework-free)            ← plain + instrumented sorts, metadata, registry
workers/benchmark.worker.ts             ← runs lib/benchmark/engine inside a dedicated worker
```

Dependency direction is strictly downward. `algorithms/` and `lib/` never import React, Jotai or components
(`lib/benchmark/client.ts` and `lib/storage/history.ts` use browser APIs — `Worker`, `indexedDB` — but no UI code).

## Key modules

| Module | Responsibility |
| --- | --- |
| `algorithms/*-sort.ts` | `sort(a)` (timing) and `instrumented(a)` generator yielding `SortEvent`s (compare / compareValue / swap / write / highlight / sorted / complete, each with a pseudocode `line`). `info.pseudocode` is IGCSE 0478 pseudocode over a one-based `Values` array; events keep zero-based indices and `describeEvent` shows them as `Values[i + 1]`. `tests/unit/pseudocode.test.ts` validates the conventions and that every event points at a matching line. |
| `algorithms/instrumentation.ts` | Counting semantics (`accumulateEvent`, `countOperations`). |
| `algorithms/registry.ts` | Algorithm map + `ALGORITHM_IMPLEMENTATION_VERSION`. |
| `lib/random/prng.ts` | Mulberry32, `deriveSeed` (fmix32-based), crypto-based `randomSeed` for the dice button only. |
| `lib/random/datasets.ts` | Versioned dataset generator (v1) for 6 distributions, `datasetFingerprint` (FNV-1a). |
| `lib/statistics/descriptive.ts` | mean, sample SD, type-7 quantiles, summary. |
| `lib/benchmark/limits.ts` | Workload limits + `assessWorkload` (shared by UI, worker, and import schema). |
| `lib/benchmark/engine.ts` | Pure, synchronous benchmark engine with injected clock. |
| `lib/benchmark/client.ts` | Worker lifecycle; cancel = `terminate()` + lazy recreation. |
| `lib/visualization/playback.ts` | `SortRunner` (one lazily-pulled generator + own array copy) and `PlaybackController` (synchronized ticks, rAF loop, speed, subscribe/onStatus). |
| `lib/serialization/schema.ts` | Zod experiment schema v1 (strict, bounded, workload-checked). |
| `lib/serialization/fragment.ts` | Fragment codec, streaming size-limited gunzip, typed decode errors. |
| `lib/serialization/base64url.ts` | Strict unpadded Base64URL. |
| `lib/serialization/export.ts` | JSON export envelope, JSON import, CSV (formula-injection safe), download helper. |
| `lib/storage/history.ts` | IndexedDB repository with validation on read (corrupt records reported, not thrown). |
| `features/laboratory/atoms.ts` | All lab atoms (see below). |
| `features/laboratory/use-benchmark-runner.ts` | Bridges write-only atoms and the module-level `BenchmarkClient`. |
| `features/sharing/use-fragment-import.ts` | Reacts to `#e=` changes, decodes, applies via `applyExperimentAtom`. |

The visualization toolbar creates a Web Audio context when sound is enabled. Its playback subscriber
samples the latest operation per panel at up to 20 times per second during continuous playback.
Each runner starts its own left-to-right sweep upon completion. Each sweep has a separate scheduled callback
and sends its runner index to the corresponding canvas and stereo channel. Disposing the session cancels every sweep.
Muting or leaving the visualization closes the context.

## Page loading and navigation

The HTML entry leaves the React root empty to avoid a flash of unstyled loading text.
TanStack Router renders the themed sorting-bar indicator for route loads pending after 180 ms, with no minimum
display time. CSS animates the incoming page inside the main landmark, keeping the header
and footer steady. Both animations run only when the user permits motion.

## State management (Jotai)

| Kind | Atoms |
| --- | --- |
| Primitive (shared config) | `seedAtom`, `distributionAtom`, `vizLeftAtom`, `vizRightAtom`, `vizSizeAtom`, `playbackSpeedAtom`, `benchAlgorithmsAtom`, `benchSizesAtom`, `repetitionsAtom`, `warmupAtom` |
| Derived | `visualizationConfigAtom`, `benchmarkConfigAtom` (sorted sizes), `workloadAtom`, `vizConfigDirtyAtom`, `currentExperimentAtom` |
| Run / session state | `vizSessionAtom` (frozen snapshot), `playbackStatusAtom` (status transitions only), `benchmarkRunAtom` (discriminated union idle / running / completed / cancelled / error), `latestResultAtom`, `importedExperimentAtom` |
| Write-only actions | `loadVisualizationAtom`, `beginBenchmarkAtom` (deep-frozen snapshot; refuses when running or blocked), `benchmarkProgressAtom`, `completeBenchmarkAtom`, `cancelBenchmarkAtom`, `failBenchmarkAtom` (all ignore stale updates), `applyExperimentAtom` (coordinated restore, refuses while running), `dismissImportedAtom` |
| Persistent preference | `themePreferenceAtom` (`atomWithStorage`, validated) |

Not in atoms: per-frame playback state (controller), history lists (component state + IndexedDB), large datasets
(generated in the worker or derived inside the visualization component from the session snapshot).

## Data flow

**Visualization.** `loadVisualizationAtom` freezes `{left, right, size, seed, distribution, generatorVersion}` →
component generates the dataset (≤ 128 elements) → `PlaybackController` creates one `SortRunner` per algorithm, each
with its own `Float64Array` copy and a lazily-pulled generator. Each logical tick pulls exactly one event from each
unfinished runner. Canvases subscribe to the controller and redraw per frame; text (counters, current op) re-renders
at ≤ 8–12 fps via `useThrottledVersion`. Config edits only set `vizConfigDirtyAtom`; *reset* creates a new session.

**Benchmark.** Run button → `beginBenchmarkAtom` (snapshot) → `BenchmarkClient.run(snapshot)` posts it to the worker →
the worker re-checks limits and runs `runBenchmark` (progress throttled to ≥ 100 ms) → result →
`completeBenchmarkAtom`. Cancel → `client.cancel()` terminates the worker and `cancelBenchmarkAtom` marks the state.
The client is module-level so a run survives route changes.

**Sharing.** `currentExperimentAtom` builds a schema-v1 `Experiment` from current config (+ the latest result only if
its config equals the current config). Share dialog → `encodeExperiment` (auto picks gzip only if shorter) → URL.
Opening `/lab#e=…` → `useFragmentImport` → `decodeExperiment` → `applyExperimentAtom(experiment, "url")`. Imported
results are rendered as separate (dashed / hollow / "가져옴") series and a separate table.

**History.** Save button → `historyRepository.save(experiment)` (validated). History page lists records (validated on
read), restores through `applyExperimentAtom(…, "history")`, exports JSON / CSV, copies share links (falls back to
config-only if over budget), imports JSON files (validated, ≤ 1 MiB) into history.

## Architectural decisions

1. **No backend or database.** Algorithms and datasets are deterministic and cheap to regenerate; sharing fits in a
   URL; history fits in IndexedDB. A server would add cost, ops work, privacy exposure and an attack surface without
   adding capability.
2. **URL fragment for sharing.** Fragments are never sent in HTTP requests (no server sees or logs payloads), work with
   static hosting, and do not collide with router paths or search params. Hash routing is therefore not used.
3. **Seeded PRNG.** `Math.random()` is unseeded and engine-specific. Mulberry32 uses only 32-bit integer operations,
   so a (seed, distribution, size, generator version) tuple identifies the exact array on every engine; links stay
   small because arrays are regenerated instead of transmitted.
4. **Visualization separated from benchmarking.** Animation timing reflects playback speed, not algorithm cost.
   Visualization uses logical steps; performance is measured elsewhere.
5. **Web Workers.** Long synchronous sorts would freeze the UI; a worker keeps the page responsive and allows
   *hard* cancellation (`terminate()`), which cooperative checks inside a synchronous sort could not guarantee.
6. **Separate instrumented and timed runs.** Generators and counters cost far more than the comparison itself; timing
   instrumented code would measure the instrumentation. Equivalence is enforced by tests (same output; identical
   main-array write counts via a write-counting `Proxy`).
7. **Generators for events.** Lazily pulled → O(n) memory, no unbounded precomputation, the same code drives both
   visualization and counting.
8. **Hand-written search validator on `/lab`.** Route options are in the entry chunk; using Zod there would load Zod on
   every page. Recharts is lazy-loaded once results exist.
9. **Quick sort with explicit stack, smaller part first.** Guarantees O(log n) auxiliary stack even on adversarial
   inputs (worst-case time is still O(n²); documented).

## Deployment

`wrangler.jsonc` (assets-only, no `main`): `assets.directory: ./dist`, `not_found_handling: single-page-application`,
`compatibility_date: 2026-12-18`. Verified with `wrangler deploy --dry-run` and `wrangler dev` (direct navigation to
client routes returns `index.html`).
