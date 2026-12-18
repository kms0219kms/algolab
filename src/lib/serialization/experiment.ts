import { ALGORITHM_IMPLEMENTATION_VERSION } from "@/algorithms/registry"
import type { BenchmarkConfig, BenchmarkResult } from "@/lib/benchmark/types"
import { DATASET_GENERATOR_VERSION } from "@/lib/random/datasets"
import {
  EXPERIMENT_SCHEMA_VERSION,
  type Experiment,
  type ExperimentResults,
} from "./schema"

/** Rounds to `digits` significant digits to keep payloads compact. */
export function roundSig(value: number, digits = 4): number {
  if (!Number.isFinite(value) || value === 0) return 0
  return Number(value.toPrecision(digits))
}

export function benchmarkConfigFromExperiment(e: Experiment): BenchmarkConfig {
  return {
    algorithms: [...e.algorithms],
    sizes: [...e.sizes],
    distribution: e.distribution,
    seed: e.seed,
    repetitions: e.repetitions,
    warmup: e.warmup,
    datasetGeneratorVersion: e.datasetGeneratorVersion,
  }
}

export function resultsFromBenchmark(
  result: BenchmarkResult,
  includeSamples: boolean
): ExperimentResults {
  return {
    measuredAt: result.finishedAt,
    environment: {
      userAgent: result.environment.userAgent.slice(0, 400),
      hardwareConcurrency: result.environment.hardwareConcurrency,
      timerResolutionMs:
        roundSig(result.environment.timerResolutionMs, 3) || undefined,
      crossOriginIsolated: result.environment.crossOriginIsolated,
    },
    rows: result.rows.map((row) => ({
      algorithm: row.algorithm,
      size: row.size,
      median: roundSig(row.stats.median),
      mean: roundSig(row.stats.mean),
      stdDev: roundSig(row.stats.stdDev),
      p25: roundSig(row.stats.p25),
      p75: roundSig(row.stats.p75),
      min: roundSig(row.stats.min),
      max: roundSig(row.stats.max),
      count: row.stats.count,
      batchSize: row.batchSize,
      lowConfidence: row.lowConfidence,
      verified: row.verified,
      ...(row.counts
        ? {
            comparisons: row.counts.comparisons,
            swaps: row.counts.swaps,
            writes: row.counts.writes,
          }
        : {}),
      ...(includeSamples
        ? { samples: row.samplesMs.map((s) => roundSig(s, 6)) }
        : {}),
    })),
  }
}

export interface ExperimentBuildInput {
  config: BenchmarkConfig
  visualization?: Experiment["visualization"]
  title?: string
  result?: BenchmarkResult | null
  includeSamples?: boolean
}

export function buildExperiment(input: ExperimentBuildInput): Experiment {
  const { config, result } = input
  const title = input.title?.trim()
  return {
    schemaVersion: EXPERIMENT_SCHEMA_VERSION,
    ...(title ? { title } : {}),
    datasetGeneratorVersion:
      config.datasetGeneratorVersion ?? DATASET_GENERATOR_VERSION,
    algorithmVersion:
      result?.algorithmVersion ?? ALGORITHM_IMPLEMENTATION_VERSION,
    seed: config.seed,
    distribution: config.distribution,
    sizes: [...config.sizes],
    algorithms: [...config.algorithms],
    repetitions: config.repetitions,
    warmup: config.warmup,
    ...(input.visualization ? { visualization: input.visualization } : {}),
    ...(result
      ? { results: resultsFromBenchmark(result, input.includeSamples ?? false) }
      : {}),
  }
}

/** Returns a copy without results (configuration-only sharing). */
export function configOnly(e: Experiment): Experiment {
  const { results: _results, ...rest } = e
  return rest
}

/** Returns a copy without raw samples (for URL sharing). */
export function withoutSamples(e: Experiment): Experiment {
  if (!e.results) return e
  return {
    ...e,
    results: {
      ...e.results,
      rows: e.results.rows.map(({ samples: _samples, ...row }) => row),
    },
  }
}
