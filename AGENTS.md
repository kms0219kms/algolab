# AGENTS.md — AlgoLab

Canonical development instructions for any coding agent (Claude Code, Codex, …) working in this repository.
`CLAUDE.md` only imports this file; do not put instructions anywhere else.

## Project purpose

AlgoLab is an interactive sorting-algorithm **visualization, benchmarking, and reproducible experimentation** platform,
built as an individual CS project for the high-school programming club *Programmed World (프로그램드월드)*.
It must demonstrate real CS concepts (complexity, instrumentation, reproducibility, statistics), not just animations.
Primary UI language: Korean (keep standard English algorithm names / technical terms).

## Mandatory stack

| Concern | Choice |
| --- | --- |
| Package manager / runtime for scripts | **Bun** (`bun install`, `bun add`, `bun add -d`, `bunx`, `bun run`). `bun.lock` is the only lockfile. Never add pnpm/npm/yarn lockfiles. |
| Build | Vite (not Bun's bundler) |
| Language | TypeScript, `strict` |
| UI | React 19, Tailwind CSS v4, shadcn/ui **Base UI variant** (`@base-ui/react`, style `base-luma`). **Never install Radix UI.** Lucide icons. |
| Routing | TanStack Router, file-based (`src/routes`), browser history. No hash routing. |
| Shared state | **Jotai** (feature-scoped atoms). No Zustand / Redux / TanStack Query. |
| Charts | Recharts |
| Visualization | Canvas API |
| Validation | Zod |
| Heavy compute | Native Web Workers + `performance.now()` |
| Persistence | IndexedDB (history), localStorage only via `atomWithStorage` for tiny prefs (theme) |
| Sharing | URL fragment, optional gzip via `CompressionStream` |
| Tests | Vitest (unit/integration, not `bun test`), Playwright (e2e) |
| Deploy | Cloudflare Workers Static Assets via Wrangler (static only) |

## Infrastructure restrictions

No backend, no SSR, no Next.js / TanStack Start, no Express, no D1/KV/R2/Durable Objects, no external DB,
no auth, no paid or AI APIs at runtime, no URL shorteners. Everything runs in the browser.
Do **not** deploy to a live Cloudflare account without explicit user authorization.

## Architectural constraints

- `src/algorithms`, `src/lib/**`, `src/workers` domain code must not import React, Jotai or the DOM
  (workers may use worker globals only).
- Each algorithm has a **plain** implementation (used for timing) and an **instrumented generator**
  (used for visualization events and operation counting). Their behavioral equivalence is enforced by tests
  (identical output, identical main-array write counts). Change both together and bump
  `ALGORITHM_IMPLEMENTATION_VERSION` in `src/algorithms/registry.ts` if behavior/counts change.
- Datasets come only from `src/lib/random` (seeded Mulberry32). Never use `Math.random()` for datasets.
  Any change to generated output requires bumping `DATASET_GENERATOR_VERSION` and keeping the old version
  decodable or explicitly rejected.
- Timing excludes generation, cloning, instrumentation, messaging, rendering. See `docs/BENCHMARK_METHODOLOGY.md`.
- Benchmark cancellation = terminate + recreate the worker.
- Experiments are captured as an immutable snapshot at start; changing config never affects a running run.
- Imported URL/JSON data is untrusted: size-limited, Zod-validated, never evaluated, never auto-run.
- Atoms: primitive atoms for config, derived atoms for computed values, write-only atoms for coordinated actions.
  Do not store animation frames / events in atoms; playback state lives in a `PlaybackController` (refs).
- URL fragment is touched only for explicit share/restore. Do not sync atoms to the URL.

## Directory structure

```
src/
  algorithms/          plain + instrumented sorting algorithms, metadata, registry
  components/ui/       shadcn (Base UI) primitives — generated, edit sparingly
  components/layout/   app shell, header, theme toggle
  components/visualization/  canvas bars, legend, pseudocode, counters
  components/benchmark/      charts, summary tables
  components/experiment/     share dialog, import banner, save-to-history button
  components/common/         algorithm colors/markers, selects
  features/laboratory/       lab atoms, visualization + benchmark panels, benchmark runner hook
  features/experiment-history/ history loading hook
  features/sharing/          URL-fragment import hook
  features/preferences/      theme preference atom (atomWithStorage)
  hooks/                     generic hooks (throttled subscription)
  lib/random/          PRNG + dataset generation
  lib/statistics/      descriptive statistics
  lib/benchmark/       benchmark engine (pure), workload limits, worker client
  lib/serialization/   experiment schema, base64url, fragment codec, JSON/CSV export
  lib/storage/         IndexedDB repository
  lib/visualization/   playback controller
  routes/              TanStack file routes (routeTree.gen.ts is generated — do not edit)
  workers/             benchmark.worker.ts
tests/unit/            Vitest
tests/e2e/             Playwright
docs/                  spec, architecture, methodology, log, TODO
```

## Commands

```bash
bun install            # install deps
bun run dev            # Vite dev server
bun run build          # typecheck (tsc -b) + production build to dist/
bun run preview        # Vite preview of dist/
bun run preview:cf     # build + `wrangler dev` (local Workers Static Assets emulation)
bun run typecheck      # tsc -b
bun run lint           # eslint
bun run test           # vitest run
bun run test:e2e       # playwright (builds + vite preview on :4173 automatically); first time: bunx playwright install chromium
bun run check          # typecheck + lint + unit tests + build
bun run deploy         # build + wrangler deploy  (ONLY with explicit owner authorization)
```

Add components with `bunx shadcn@latest add <name>` (the project is already configured for Base UI).

## Coding conventions

- Formatting: Prettier (`bun run format`, config in `.prettierrc`, print width 80).
- No `@ts-ignore`, no `as any`, no unsafe assertions to silence errors; fix the types.
- Prefer browser-native APIs over dependencies. Justify every new dependency in `docs/DEVELOPMENT_LOG.md`.
- Korean user-facing copy; code identifiers and comments in English.
- Colors are never the only carrier of information (add labels, glyphs, dash patterns).
- Respect `prefers-reduced-motion`.

## Testing requirements

- Unit tests for every algorithm (edge cases + plain/instrumented consistency), PRNG/dataset determinism,
  statistics, serialization (round trips, Unicode, malformed input, limits), workload limits, atoms, storage.
- E2E for critical flows (lab, playback, benchmark run/cancel, share/restore, history, routes, responsive, theme).
- Never assert on exact execution times.

## Definition of done

A change is done when `bun run check` passes (typecheck, lint, unit tests, build), relevant e2e tests pass,
and the docs below reflect the real state.

## Documentation maintenance

Keep these current — another agent must be able to resume from them alone:
`README.md`, `docs/PROJECT_SPEC.md`, `docs/ARCHITECTURE.md`, `docs/BENCHMARK_METHODOLOGY.md`,
`docs/DEVELOPMENT_LOG.md` (append real progress, decisions, problems, test results — never fabricate),
`docs/TODO.md` (current status per phase).
