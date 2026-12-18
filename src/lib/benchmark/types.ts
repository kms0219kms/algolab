import type { AlgorithmId, OperationCounts } from "@/algorithms/types"
import type { Distribution } from "@/lib/random/datasets"
import type { SampleSummary } from "@/lib/statistics/descriptive"

/** Immutable benchmark configuration snapshot. */
export interface BenchmarkConfig {
  readonly algorithms: readonly AlgorithmId[]
  readonly sizes: readonly number[]
  readonly distribution: Distribution
  readonly seed: number
  readonly repetitions: number
  readonly warmup: number
  readonly datasetGeneratorVersion: number
}

export interface BenchmarkEnvironment {
  userAgent: string
  hardwareConcurrency: number | null
  crossOriginIsolated: boolean
  /** Smallest observed positive difference between consecutive performance.now() readings, in ms. */
  timerResolutionMs: number
}

export interface BenchmarkRow {
  algorithm: AlgorithmId
  size: number
  /** Per-sort durations in ms (batch duration / batchSize), one per repetition. */
  samplesMs: number[]
  /** Number of sorts timed back-to-back per sample (≥ 1). */
  batchSize: number
  stats: SampleSummary
  /** Deterministic operation counts for the dataset, or null when above the counting limit. */
  counts: OperationCounts | null
  /** True when the measured batch durations are close to the timer resolution. */
  lowConfidence: boolean
  /** Output verified to be sorted (non-decreasing) after timing. */
  verified: boolean
  datasetFingerprint: string
}

export interface BenchmarkResult {
  config: BenchmarkConfig
  algorithmVersion: number
  startedAt: string
  finishedAt: string
  environment: BenchmarkEnvironment
  rows: BenchmarkRow[]
}

export interface BenchmarkProgress {
  completedSteps: number
  totalSteps: number
  algorithm: AlgorithmId | null
  size: number | null
  phase: "generate" | "count" | "warmup" | "measure" | "done"
}
