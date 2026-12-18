# TODO / status

Status legend: [ ] pending · [~] in progress · [x] done

## Phase 1 — Foundation
- [x] Bun + Vite + TS strict, shadcn Base UI, TanStack Router (file-based), Jotai, theme (light/dark/system), layout
- [x] Vitest, Playwright, Wrangler config (assets-only SPA), AGENTS.md / CLAUDE.md / docs

## Phase 2 — Algorithm core
- [x] 6 algorithms (plain + instrumented generator), Korean metadata, pseudocode (Cambridge IGCSE 0478 style), registry, versioning
- [x] Mulberry32 PRNG, dataset generator v1 (6 distributions), workload limits, unit tests

## Phase 3 — Visualization
- [x] Playback controller (lazy events, synchronized ticks), canvas renderer, side-by-side lab, pseudocode, counters,
      legend with glyphs, snapshot isolation, keyboard shortcuts

## Phase 4 — Benchmarking
- [x] Pure engine (adaptive batching, warm-up, rotation, verification), worker, client (cancel = terminate)
- [x] Statistics, charts (linear/log, metric & algorithm toggles, IQR bars), tables, methodology note

## Phase 5 — Sharing & persistence
- [x] Zod schema v1, fragment codec (json/gzip + Base64URL), streaming decompression limit, import flow
- [x] IndexedDB history, JSON/CSV export, JSON import, share-link copy with budget fallback

## Phase 6 — Final quality
- [x] Algorithm list/detail pages, about/methodology page, 404s, responsive checks, e2e suite, build verification
- [x] Cloudflare config verified locally (dry-run + wrangler dev)
- [x] Slow route-loading feedback, page entrance transitions, and reduced-motion handling
- [x] Optional stereo sorting tones during playback, manual stepping and each panel’s completion sweep

## Open items / ideas (not started)
- [ ] Deploy to Cloudflare — **requires the owner's explicit authorization** (`bunx wrangler login`, `bun run deploy`).
- [ ] Stability test harness: sort (key, originalIndex) records to empirically verify the `stable` flags
      (algorithms currently operate on plain numbers only).
- [ ] Optional per-trial datasets (derived seeds per repetition) as an alternative to reusing one dataset per size.
- [ ] Automated accessibility audit (e.g. axe) in Playwright; manual screen-reader pass.
- [ ] Theoretical-curve overlay (normalized f(n)) on the operation-count chart.
- [ ] Hybrid algorithms (introsort, Timsort) — would need `ALGORITHM_IMPLEMENTATION_VERSION` bump.
- [ ] Cross-origin isolation headers (COOP/COEP via `_headers`) to improve timer resolution; evaluate impact first.
