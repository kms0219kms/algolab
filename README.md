# AlgoLab

**정렬 알고리즘을 관찰하고, 측정하고, 재현하는 실험실** — an interactive sorting-algorithm visualization,
benchmarking and reproducible-experimentation platform. Built as an individual computer-science project for the
high-school programming club **Programmed World (프로그램드월드)**.

Everything runs in the browser: no backend, no database, no accounts.

## Features

- **Side-by-side visualization** of two algorithms on identical seeded input (Canvas), synchronized by *logical steps*,
  with play / pause / step / run-to-end / reset, speed control, live comparison / swap / write counters, current-operation
  description, optional stereo sorting tones and a left-to-right pass as each panel finishes, pseudocode line highlighting and a legend that does not rely on color alone.
- **Benchmark engine in a Web Worker**: deterministic datasets, warm-up, adaptive batching for small inputs,
  rotated execution order, raw samples, median / mean / standard deviation / IQR / CV, low-confidence flags, output
  verification, and deterministic operation counts from separate instrumented runs. Cancellation terminates the worker.
- **Charts and tables** (Recharts): time / comparisons / writes / swaps vs n, linear or log axes, per-algorithm toggles,
  IQR error bars, theoretical complexity and `comparisons / f(n)` ratios, imported vs new results clearly separated.
- **Database-free sharing**: versioned, Zod-validated experiment encoded into the URL fragment
  (`/lab#e=v1.gzip.<base64url>`), with strict size / workload limits and gzip-bomb protection. Imported experiments
  are never auto-run.
- **Local history** in IndexedDB with restore, delete, clear (with confirmation), JSON export / import and CSV export.
- Korean UI, light / dark / system theme, responsive layout, keyboard support, `prefers-reduced-motion`.

## Algorithms

Bubble, Selection, Insertion, Merge (top-down), Quick (Hoare partition, median-of-three, explicit stack with
smaller-part-first → O(log n) stack), Heap. See `/algorithms` in the app or `src/algorithms/`.

## Tech stack

Bun · Vite · React 19 · TypeScript (strict) · TanStack Router (file-based) · Jotai · Tailwind CSS v4 ·
shadcn/ui (**Base UI** variant) · Lucide · Recharts · Canvas API · Zod · Web Workers · IndexedDB ·
Compression Streams · Vitest · Playwright · Cloudflare Workers Static Assets (Wrangler).

## Getting started

Requires [Bun](https://bun.sh) (the only package manager used; `bun.lock` is the lockfile).

```bash
bun install
bun run dev            # http://localhost:5173
```

| Task | Command |
| --- | --- |
| Dev server | `bun run dev` |
| Production build (typecheck + Vite) | `bun run build` |
| Preview build (Vite) | `bun run preview` |
| Preview on local Workers runtime | `bun run preview:cf` |
| Type check | `bun run typecheck` |
| Lint | `bun run lint` |
| Unit / integration tests (Vitest) | `bun run test` |
| E2E tests (Playwright) | `bunx playwright install chromium` (once), then `bun run test:e2e` |
| Everything except e2e | `bun run check` |
| Deploy to Cloudflare | `bun run deploy` *(requires `bunx wrangler login`; only with the owner's authorization)* |

## Deployment

`wrangler.jsonc` deploys `dist/` as **Workers Static Assets** with
`not_found_handling: "single-page-application"`, so direct navigation / refresh on `/lab`, `/history`, … serves
`index.html`. No Worker script, bindings or paid products are used. Verify locally with `bun run preview:cf`, or
validate without uploading via `bunx wrangler deploy --dry-run`.

## Documentation

- [`AGENTS.md`](AGENTS.md) — canonical instructions for coding agents (CLAUDE.md imports it)
- [`docs/PROJECT_SPEC.md`](docs/PROJECT_SPEC.md) — requirements
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — structure and design decisions
- [`docs/BENCHMARK_METHODOLOGY.md`](docs/BENCHMARK_METHODOLOGY.md) — measurement, statistics, counting rules, PRNG
- [`docs/DEVELOPMENT_LOG.md`](docs/DEVELOPMENT_LOG.md) — progress, decisions, problems, test results
- [`docs/TODO.md`](docs/TODO.md) — status and next steps
