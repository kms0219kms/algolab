import { countOperations } from "@/algorithms/instrumentation"
import {
  ALGORITHMS,
  ALGORITHM_IMPLEMENTATION_VERSION,
} from "@/algorithms/registry"
import type { AlgorithmId, OperationCounts } from "@/algorithms/types"
import { datasetFingerprint, generateDataset } from "@/lib/random/datasets"
import { deriveSeed, mulberry32 } from "@/lib/random/prng"
import { summarize } from "@/lib/statistics/descriptive"
import { LIMITS, countingEnabled } from "./limits"
import type {
  BenchmarkConfig,
  BenchmarkEnvironment,
  BenchmarkProgress,
  BenchmarkResult,
  BenchmarkRow,
} from "./types"

/**
 * Pure benchmark engine. Runs synchronously; intended to be executed inside a Web Worker.
 * No React / DOM dependencies. The clock is injected for testability.
 */

/** Target wall time of one timed batch. Small sorts are batched until roughly this long. */
export const TARGET_BATCH_MS = 10
/** Batches shorter than max(MIN_RELIABLE_MS, 20 × timer resolution) are flagged low-confidence. */
export const MIN_RELIABLE_MS = 1
/** Upper bound on calibration rounds per (algorithm, size). */
export const MAX_CALIBRATION_ITERATIONS = 12
/** Minimum interval between progress callbacks. */
export const PROGRESS_INTERVAL_MS = 100

export interface EngineHooks {
  now: () => number
  onProgress?: (progress: BenchmarkProgress) => void
  environment: Omit<BenchmarkEnvironment, "timerResolutionMs">
}

export function estimateTimerResolution(
  now: () => number,
  iterations = 2000
): number {
  let best = Number.POSITIVE_INFINITY
  let prev = now()
  for (let i = 0; i < iterations; i++) {
    const t = now()
    const d = t - prev
    if (d > 0 && d < best) best = d
    prev = t
  }
  return Number.isFinite(best) ? best : 1
}

function isSorted(a: Int32Array): boolean {
  for (let i = 1; i < a.length; i++) if (a[i - 1] > a[i]) return false
  return true
}

function seededShuffle<T>(items: readonly T[], seed: number): T[] {
  const out = [...items]
  const rng = mulberry32(seed)
  for (let i = out.length - 1; i > 0; i--) {
    const j = rng.nextInt(i + 1)
    const t = out[i]
    out[i] = out[j]
    out[j] = t
  }
  return out
}

export function totalSteps(config: BenchmarkConfig): number {
  // per (algorithm, size): count + calibrate + warmup + repetitions
  return (
    config.sizes.length *
    config.algorithms.length *
    (2 + config.warmup + config.repetitions)
  )
}

export function runBenchmark(
  config: BenchmarkConfig,
  hooks: EngineHooks
): BenchmarkResult {
  const { now } = hooks
  const startedAt = new Date().toISOString()
  const timerResolutionMs = estimateTimerResolution(now)
  const reliableMs = Math.max(MIN_RELIABLE_MS, 20 * timerResolutionMs)
  const total = totalSteps(config)
  let done = 0
  let lastReport = -Infinity

  const report = (
    p: Omit<BenchmarkProgress, "completedSteps" | "totalSteps">,
    force = false
  ) => {
    const t = now()
    if (!force && t - lastReport < PROGRESS_INTERVAL_MS) return
    lastReport = t
    hooks.onProgress?.({ ...p, completedSteps: done, totalSteps: total })
  }

  const rows: BenchmarkRow[] = []
  const sizes = [...config.sizes].sort((a, b) => a - b)

  for (const size of sizes) {
    report({ algorithm: null, size, phase: "generate" }, true)
    // Input generation is outside every timed region.
    const data = generateDataset({
      seed: config.seed,
      distribution: config.distribution,
      size,
      generatorVersion: config.datasetGeneratorVersion,
    })
    const fingerprint = datasetFingerprint(data)
    const order = seededShuffle(
      config.algorithms,
      deriveSeed(config.seed, size, 0x0bde)
    )

    // 1) Instrumented counting runs (separate from timing; never timed).
    const counts = new Map<AlgorithmId, OperationCounts | null>()
    const verified = new Map<AlgorithmId, boolean>()
    for (const id of order) {
      report({ algorithm: id, size, phase: "count" })
      if (countingEnabled(id, size)) {
        const copy = data.slice()
        counts.set(id, countOperations(ALGORITHMS[id].instrumented, copy))
        verified.set(id, isSorted(copy))
      } else {
        counts.set(id, null)
      }
      done++
    }

    // Reusable sort buffers; filled from `data` *before* the clock starts.
    const maxBatchForMemory = Math.max(
      1,
      Math.floor(LIMITS.maxBatchElements / Math.max(1, size))
    )
    const maxK = Math.min(LIMITS.maxBatchSize, maxBatchForMemory)
    const buffers: Int32Array[] = []
    const timeBatch = (id: AlgorithmId, k: number): number => {
      const sort = ALGORITHMS[id].sort
      while (buffers.length < k) buffers.push(new Int32Array(size))
      for (let b = 0; b < k; b++) buffers[b].set(data)
      const t0 = now()
      for (let b = 0; b < k; b++) sort(buffers[b])
      const t1 = now()
      return t1 - t0
    }

    // 2) Calibration: grow the batch until one batch lasts ≥ TARGET_BATCH_MS (or a limit is hit).
    //    Starting from k = 1 and re-measuring avoids under-sizing batches because of a cold (pre-JIT) first run.
    const batchSizes = new Map<AlgorithmId, number>()
    for (const id of order) {
      report({ algorithm: id, size, phase: "warmup" })
      let k = 1
      for (
        let iteration = 0;
        iteration < MAX_CALIBRATION_ITERATIONS;
        iteration++
      ) {
        const elapsed = timeBatch(id, k)
        if (elapsed >= TARGET_BATCH_MS || k >= maxK) break
        const estimate =
          elapsed > 0 ? Math.ceil((k * TARGET_BATCH_MS) / elapsed) : k * 8
        k = Math.min(maxK, Math.max(k + 1, Math.min(estimate, k * 8)))
      }
      batchSizes.set(id, k)
      done++
    }

    // 3) Warm-up (JIT), interleaved across algorithms.
    for (let w = 0; w < config.warmup; w++) {
      for (const id of order) {
        report({ algorithm: id, size, phase: "warmup" })
        timeBatch(id, batchSizes.get(id) ?? 1)
        done++
      }
    }

    // 4) Measurements. Algorithm order rotates each repetition to reduce ordering bias.
    const samples = new Map<AlgorithmId, number[]>(order.map((id) => [id, []]))
    const batchDurations = new Map<AlgorithmId, number[]>(
      order.map((id) => [id, []])
    )
    for (let r = 0; r < config.repetitions; r++) {
      for (let x = 0; x < order.length; x++) {
        const id = order[(x + r) % order.length]
        report({ algorithm: id, size, phase: "measure" })
        const k = batchSizes.get(id) ?? 1
        const duration = timeBatch(id, k)
        samples.get(id)?.push(duration / k)
        batchDurations.get(id)?.push(duration)
        if (!verified.has(id)) verified.set(id, isSorted(buffers[k - 1]))
        done++
      }
    }

    for (const id of config.algorithms) {
      const s = samples.get(id) ?? []
      const batchStats = summarize(batchDurations.get(id) ?? [])
      rows.push({
        algorithm: id,
        size,
        samplesMs: s,
        batchSize: batchSizes.get(id) ?? 1,
        stats: summarize(s),
        counts: counts.get(id) ?? null,
        lowConfidence: !(batchStats.median >= reliableMs),
        verified: verified.get(id) ?? false,
        datasetFingerprint: fingerprint,
      })
    }
  }

  report({ algorithm: null, size: null, phase: "done" }, true)
  return {
    config,
    algorithmVersion: ALGORITHM_IMPLEMENTATION_VERSION,
    startedAt,
    finishedAt: new Date().toISOString(),
    environment: { ...hooks.environment, timerResolutionMs },
    rows,
  }
}
