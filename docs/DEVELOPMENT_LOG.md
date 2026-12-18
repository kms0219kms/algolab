# Development log

Entries record what was actually done, decided, broken and fixed. Newest last.

## 2026-12-18 — Phases 1–6 initial implementation (Claude Code)

### Starting point
- Repository contained a shadcn/ui **Base UI** Vite template (`components.json` style `base-luma`, `@base-ui/react`
  1.10, React 19.3, Vite 8, TS 6, Tailwind v4) installed with Bun (`bun.lock`). Preserved and extended it.
- The owner first specified pnpm, then amended the spec to **Bun** before any pnpm install happened, so no pnpm
  artifacts were ever created. `packageManager: bun@1.4.5`.

### Dependencies added (and why)
- `@tanstack/react-router` + `@tanstack/router-plugin` (file-based routing), `jotai` (state, amendment),
  `recharts` (charts), `zod` (schema validation) — all mandatory.
- Dev: `vitest`, `@playwright/test`, `wrangler`, `fake-indexeddb` (IndexedDB in Node tests — no browser IndexedDB in
  Vitest's node environment).
- shadcn components via `bunx shadcn@latest add …` (Base UI variants; verified no Radix import anywhere).
  `sonner` came with the toast component; its generated `next-themes` dependency was **removed** and the toaster now
  reads the Jotai theme atom.
- Not added: `motion` (Canvas covers visualization), jsdom/testing-library (domain logic and atoms are tested with
  `createStore()` in Node; UI is covered by Playwright).

### Decisions
- Cloudflare: read the official SPA / static-assets docs. Assets-only config (no `main`) with
  `not_found_handling: "single-page-application"`; Cloudflare Vite plugin is optional for static SPAs, so not used.
- Algorithms: each has a plain `sort` and an instrumented generator. Considered a single implementation parameterized
  by a probe object, rejected because the probe calls would distort timing. Equivalence is enforced by tests instead.
- Quick sort: Hoare partition + median-of-three + explicit `Int32Array` stack, smaller part first (O(log n) stack).
- Visualization events are pulled lazily from generators (no precomputed event arrays).
- Benchmark: one dataset per size reused across repetitions; per-size seeded algorithm order, rotated each repetition.
- Sharing envelope `v1.<json|gzip>.<base64url>`; gzip used only when shorter. Limits: 24 000 encoded chars, 128 KiB
  decoded (checked while streaming), 6 000-char share-URL budget.
- The `/lab` search validator is hand-written so Zod is not pulled into the entry chunk; Recharts results view is
  lazy-loaded. Entry chunk ≈ 184 kB gzip (react-dom, Base UI, router); warning threshold raised to 600 kB with a note.

### Problems encountered and fixes
- TS 6 typed-array generics: `CompressionStream`/`DecompressionStream` reject `ReadableStream<Uint8Array<ArrayBufferLike>>`.
  Fixed by typing byte buffers as `Uint8Array<ArrayBuffer>` and the source stream as `ReadableStream<BufferSource>`
  (no casts).
- `eslint-plugin-react-hooks` v7 `set-state-in-effect`: draft inputs synced via effects were rewritten to the
  "adjust state during render" pattern.
- First browser run showed many **low-confidence** rows for small n: calibration used a single cold (pre-JIT) run, so
  batch sizes were underestimated. Replaced with adaptive calibration (grow k until a batch ≥ 10 ms, ≤ 12 rounds).
  Low-confidence flags disappeared for n ≥ 500 on the dev machine.
- Recharts legend overlapped the x-axis label → legend moved to the top, axis labels added.
- E2E: Base UI `Switch` renders a hidden `<input>` sharing the label → tests use `getByRole("switch")`. The cancel test's
  first config exceeded the hard workload cap (button correctly disabled) → reduced to a heavy-but-allowed config that
  exercises the confirmation dialog.
- Tooling: `pkill -f`/`pgrep -f` with a pattern also matched the invoking shell and killed it; processes are now
  stopped by PID only.

### Verification (actual results on this machine)
- `bun run check`: typecheck ✓, lint ✓ (0 problems), Vitest **203 passed** (7 files), production build ✓.
- `bun run test:e2e` (Chromium headless shell 161, desktop + Pixel 7 projects): **32 passed, 1 skipped**
  (mobile-only test skipped in the desktop project).
- `bunx wrangler deploy --dry-run`: config valid, 28 asset files, no bindings. `wrangler dev`: `/`, `/lab`,
  `/algorithms/quick`, `/history` all return `index.html` (SPA fallback). **Not deployed** (no authorization requested).
- Manual screenshots (light, dark, mobile) reviewed for layout; no console errors on any route.

## 2026-12-18 — Pseudocode converted to Cambridge IGCSE 0478 conventions

### What changed
- All six `info.pseudocode` listings rewritten in Cambridge IGCSE Computer Science 0478 (2026–2028, v6) style:
  uppercase keywords, PascalCase identifiers, `←`, `<>`/`<=`/`>=`, `DIV`, explicit `DECLARE`s, one-based
  `Values : ARRAY[1:N] OF INTEGER`, 4-space blocks, THEN/ELSE indented 2, procedures (`Swap`, `Push`, `SiftDown`,
  `MergeSort`) defined before the main program, `//` comments. No blank or continuation lines are needed, so every
  line is a numbered statement line.
- Faithfulness to the implementations: index arithmetic shifted to one-based (merge split `DIV(Low + High - 1, 2)`
  reproduces the zero-based `(lo + hi) >>> 1` split exactly; heap children `2 * Root`, `2 * Root + 1`; quick sort
  `DIV(Low + High, 2)` and the push-order test are unchanged in form). `break`/`return`/`continue` have no IGCSE
  equivalent, so bubble sort uses a `Swapped`-guarded WHILE, insertion sort and `SiftDown` use a `Done` flag, Hoare
  partition uses REPEAT…UNTIL, and the quick-sort `continue` became `IF Low < High`. Because IGCSE `AND` is not
  short-circuit, guarded array reads (insertion `j >= 1`, heap `Child < Size`) are nested IFs.
- Event `line` indices remapped in every instrumented generator (now one event per precise line, e.g. each
  median-of-three comparison has its own line). Highlight labels and `describeEvent` now show one-based indices
  (`Values[i + 1]`, `분할 [lo..hi]`, `Key =`, `Pivot =`) so they match the listing. Event payloads, operation counts
  and sorting behavior are unchanged, so `ALGORITHM_IMPLEMENTATION_VERSION` was not bumped.
- `PseudocodeView` uses a new `font-pseudocode` theme font (`'Courier New', Courier, monospace`).
- New `tests/unit/pseudocode.test.ts`: structural validator (indentation, THEN/ELSE offset, matched block
  terminators, ASCII + `←` only, no `_`/`==`/`!=`/`&&`, procedures before main program) and an event→line check
  (compares on `IF`/`UNTIL` lines, swaps on `CALL Swap`, writes on `Values[...] ←`, `complete` on the last line).

### Verification
- `bun run check`: typecheck ✓, lint ✓, Vitest **222 passed** (8 files), build ✓.
- `bun run test:e2e`: **32 passed, 1 skipped**.

## Page loading and transitions

- Added themed sorting bars and Korean status text for startup and slow route loads.
  Incoming page content fades and moves up 4 px over 180 ms. Reduced-motion mode keeps
  the status static and shows incoming content immediately.
- Added a Playwright test that holds the initial script and a lazy route chunk to verify
  both loading states, page arrival, and the reduced-motion style.
- Verification: `bun run check` passed (222 unit tests). Playwright passed 33 tests
  and skipped the mobile-only layout test on desktop.

## Sorting audio

- Added an opt-in sound toggle to the visualization toolbar. Comparison, swap and write
  events generate short sine tones from 165 to 1320 Hz, panned toward the corresponding
  panel. Continuous playback samples the latest visible operations to bound audio work.
- The playback controller, experiment snapshot and benchmark worker are unchanged.
- Verification: `bun run check` passed (222 unit tests). The full Playwright run had
  33 passes including sound playback and muting, one mobile-only skip, and one startup
  loading failure because the status element in the working copy of index.html was commented out.

## Sorted result playback

- All completion paths trigger one shared sweep from the first sorted value to the last.
  Both canvases mark the same index, and enabled audio plays one centered tone per value.
  Reduced motion keeps the final bars static. Reset and unmount cancel further sweep steps.
- Verification: `bun run check` passed (226 unit tests), and all four visualization
  Playwright tests passed, including a check of the final tone count and pitch order.

## Initial HTML loading text

- Removed the commented startup indicator and its unused CSS selector. The static HTML
  intentionally omits loading text to avoid flashing it before styles apply.
- Updated Playwright to check the initial HTML with JavaScript disabled. A separate
  slow-navigation test still checks the styled router indicator and page transition.
- Verification: `bun run check` passed (226 unit tests). The full Playwright suite
  passed 36 tests with one mobile-only test skipped on desktop.

## Independent completion playback

- Each runner now starts its own final pass when it finishes. The canvas and audio
  use the runner index so the moving marker and tones stay in that runner’s panel
  and stereo channel. The other runner can continue sorting during the pass.
- Added coverage for either panel finishing first and for one complete sequence per
  runner across play, manual stepping and run-to-end.
- Verification: `bun run check` passed (227 unit tests). Playwright passed 36 tests
  with one mobile-only test skipped on desktop.
