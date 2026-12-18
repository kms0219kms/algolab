# AlgoLab — Project Specification (condensed, current)

This is the authoritative condensed form of the original specification plus its amendments
(Jotai state management; Bun instead of pnpm). Implementation details live in `ARCHITECTURE.md`.

## 1. Purpose

Interactive sorting-algorithm visualization, benchmarking and reproducible experimentation platform for the
Programmed World (프로그램드월드) club. Must demonstrate CS concepts (complexity, instrumentation, reproducibility,
statistics), architectural reasoning and empirical analysis — not just animations.

## 2. Mandatory stack

Bun (package manager / script runner; `bun.lock` only; no pnpm/npm/yarn), Vite (build), React, TypeScript strict,
TanStack Router (file-based, browser history), Tailwind CSS v4, shadcn/ui **Base UI** variant (no Radix), Lucide,
Recharts, Canvas, native Web Workers + Performance API, Zod, Compression Streams, IndexedDB, **Jotai** (shared state),
Vitest (not `bun test`), Playwright, Wrangler (Cloudflare Workers Static Assets).

Forbidden: Next.js, TanStack Start, SSR, any backend server, D1/KV/R2/Durable Objects, external DBs, auth, paid or AI
APIs at runtime, Zustand/Redux/TanStack Query, URL shorteners.

## 3. Routes

`/` landing · `/lab` laboratory (`?tab=visualize|benchmark`) · `/algorithms` · `/algorithms/$algorithmId` ·
`/history` · `/about`. URL fragment is reserved for `#e=` experiment payloads.

## 4. Algorithms

Bubble, Selection, Insertion, Merge, Quick, Heap — each with plain implementation, instrumented event generator,
complexity (best/avg/worst/space), stability, in-place, Korean explanation, pseudocode, use cases, limitations and
implementation notes. Displayed pseudocode follows Cambridge IGCSE Computer Science 0478 (2026–2028) conventions:
uppercase keywords, PascalCase identifiers (plus conventional `i`, `j`, `k`), `←` assignment, `<>`/`<=`/`>=`,
`DIV`/`MOD`, 4-space blocks with THEN/ELSE indented 2, explicit array bounds with a one-based `Values[1:N]` array,
procedures defined before the main program, `//` comments, numbered lines, Courier New font. It mirrors the
implementations exactly (indices shifted by one; `break`/`return`/`continue` rewritten with flags or REPEAT/UNTIL and
nested IFs, because IGCSE AND is not short-circuit). Must handle empty, single, duplicates, negatives, sorted, reversed, random; quick sort must not
overflow the stack.

## 5. Visualization

Two algorithms side by side on separate copies of one seeded dataset (4–128 elements); synchronized logical playback;
start / pause / resume / step / run-to-end / reset; speed; distribution / size / seed; current operation; counters;
pseudocode highlighting; legend; events generated lazily (never precomputed).

Sound starts muted. During playback or a single step, a comparison, swap or write can sound a short tone.
Higher values produce higher pitches. The two panels pan left and right. As each sort finishes, its panel highlights every final bar once,
from left to right, and plays one tone per value on its own channel when sound is enabled. Reduced motion suppresses the moving marker.

## 6. Datasets

Mulberry32 PRNG, `deriveSeed(seed, distributionCode, size)`; distributions uniform, sorted, reversed, nearly sorted,
few unique, all equal; generator versioned independently (`DATASET_GENERATOR_VERSION`).

## 7. Benchmark

Dedicated worker, `performance.now()`, timing excludes generation / cloning / messaging / rendering; separate counting
runs; warm-up; rotated order; deterministic datasets shared across algorithms; batching + low-confidence flags; raw
samples, median, mean, SD, IQR; comparisons / swaps / writes; workload limits with confirmation for heavy runs; cancel
by terminating the worker; no fabricated or theoretical substitute values.

## 8. Results display

Time / comparisons / writes vs n; linear & log scales; metric + algorithm selection; tables; variability (IQR bars,
SD, CV); theoretical vs measured vs deterministic counts vs imported vs new clearly distinguished; methodology notes.

## 9. Sharing

Versioned schema → validate → JSON → UTF-8 → optional gzip → Base64URL (unpadded) → `#e=v1.<json|gzip>.<payload>`.
Config-only and config+results modes. Strict limits (encoded size, streamed decompressed size, algorithms, sizes,
repetitions, workload). Untrusted input; never eval; never auto-run; URL budget with fallback to config-only / JSON.

## 10. History

IndexedDB: save, list, restore, delete, clear (confirm), JSON export / import (validated), CSV export, share links;
graceful handling of unavailable storage, quota errors, corrupted records; no implied sync/backup.

## 11. UI/UX

Korean primary language; scientific / developer-tool aesthetic; light / dark / system; responsive; accessible
(keyboard, labels, contrast, reduced motion, no color-only information); meaningful empty / loading / error / running /
paused / cancelled / completed states; no fake data or nonfunctional controls.

## 12. State management (amendment)

Jotai feature-scoped atoms: primitive (config), derived (benchmark config, workload, current experiment), write-only
actions (begin/complete/cancel/fail benchmark, load visualization session, apply imported experiment).
`atomWithStorage` only for theme. Immutable snapshots at run start. Playback frames in a controller, not atoms.
Progress throttled. Datasets generated in the worker, not in atoms. No URL ↔ atom syncing.

## 13. Deployment

Static SPA on Cloudflare Workers Static Assets (`assets.directory = ./dist`,
`not_found_handling = single-page-application`). Never deploy without explicit owner authorization.

## 14. Testing

Vitest: sorting correctness/edge cases, PRNG/dataset determinism, counting consistency, statistics, serialization
round trips, Unicode, compressed/uncompressed links, invalid payloads, unsupported versions, workload limits, atoms,
storage. Playwright: lab, playback, benchmark run/cancel, share/restore, history, direct navigation, responsive, theme.
No exact timing assertions.
