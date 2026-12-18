import { ALGORITHMS } from "@/algorithms/registry"
import type { AlgorithmId } from "@/algorithms/types"
import { estimatedOps } from "@/lib/benchmark/limits"
import type { BenchmarkResult } from "@/lib/benchmark/types"
import type { ExperimentResults } from "@/lib/serialization/schema"

export type ResultSource = "local" | "imported"

/** Source-agnostic row used by charts and tables. */
export interface ResultPoint {
  source: ResultSource
  algorithm: AlgorithmId
  size: number
  median: number
  mean: number
  stdDev: number
  p25: number
  p75: number
  min: number
  max: number
  count: number
  batchSize: number
  lowConfidence: boolean
  verified: boolean
  comparisons: number | null
  swaps: number | null
  writes: number | null
}

export function pointsFromLocal(result: BenchmarkResult): ResultPoint[] {
  return result.rows.map((r) => ({
    source: "local",
    algorithm: r.algorithm,
    size: r.size,
    median: r.stats.median,
    mean: r.stats.mean,
    stdDev: r.stats.stdDev,
    p25: r.stats.p25,
    p75: r.stats.p75,
    min: r.stats.min,
    max: r.stats.max,
    count: r.stats.count,
    batchSize: r.batchSize,
    lowConfidence: r.lowConfidence,
    verified: r.verified,
    comparisons: r.counts?.comparisons ?? null,
    swaps: r.counts?.swaps ?? null,
    writes: r.counts?.writes ?? null,
  }))
}

export function pointsFromImported(results: ExperimentResults): ResultPoint[] {
  return results.rows.map((r) => ({
    source: "imported",
    algorithm: r.algorithm,
    size: r.size,
    median: r.median,
    mean: r.mean,
    stdDev: r.stdDev,
    p25: r.p25,
    p75: r.p75,
    min: r.min,
    max: r.max,
    count: r.count,
    batchSize: r.batchSize,
    lowConfidence: r.lowConfidence,
    verified: r.verified,
    comparisons: r.comparisons ?? null,
    swaps: r.swaps ?? null,
    writes: r.writes ?? null,
  }))
}

export type Metric = "time" | "comparisons" | "writes" | "swaps"

export const METRIC_LABEL: Record<Metric, string> = {
  time: "실행 시간 중앙값 (ms)",
  comparisons: "비교 횟수",
  writes: "배열 쓰기 횟수",
  swaps: "교환 횟수",
}

export function metricValue(p: ResultPoint, metric: Metric): number | null {
  return metric === "time" ? p.median : p[metric]
}

/** Measured comparisons divided by the textbook growth function (n²/2 or n·log₂n). Not a proof of complexity. */
export function comparisonsRatio(p: ResultPoint): number | null {
  if (p.comparisons === null || p.size < 2) return null
  return (
    p.comparisons /
    estimatedOps(ALGORITHMS[p.algorithm].info.workloadClass, p.size)
  )
}
