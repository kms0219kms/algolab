import { z } from "zod"
import { ALGORITHM_IDS } from "@/algorithms/types"
import { LIMITS, assessWorkload } from "@/lib/benchmark/limits"
import {
  DISTRIBUTIONS,
  MAX_DATASET_SIZE,
  SUPPORTED_DATASET_GENERATOR_VERSIONS,
} from "@/lib/random/datasets"
import { UINT32_MAX } from "@/lib/random/prng"

/**
 * Versioned experiment schema. Treat every parsed value as untrusted input:
 * strict objects (unknown keys rejected), bounded strings/arrays/numbers, workload re-validated.
 */
export const EXPERIMENT_SCHEMA_VERSION = 1

const algorithmId = z.enum(ALGORITHM_IDS)
const nonNegInt = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)
const finiteNonNeg = z.number().min(0).max(1e9)

export const ResultRowSchema = z.strictObject({
  algorithm: algorithmId,
  size: z.number().int().min(1).max(MAX_DATASET_SIZE),
  median: finiteNonNeg,
  mean: finiteNonNeg,
  stdDev: finiteNonNeg,
  p25: finiteNonNeg,
  p75: finiteNonNeg,
  min: finiteNonNeg,
  max: finiteNonNeg,
  count: z.number().int().min(1).max(LIMITS.maxRepetitions),
  batchSize: z.number().int().min(1).max(LIMITS.maxBatchSize),
  lowConfidence: z.boolean(),
  verified: z.boolean(),
  comparisons: nonNegInt.optional(),
  swaps: nonNegInt.optional(),
  writes: nonNegInt.optional(),
  /** Raw per-sort samples (ms). Kept in local history / JSON export, stripped from share URLs. */
  samples: z.array(finiteNonNeg).max(LIMITS.maxRepetitions).optional(),
})

export const ResultsSchema = z.strictObject({
  measuredAt: z.iso.datetime(),
  environment: z
    .strictObject({
      userAgent: z.string().max(400).optional(),
      hardwareConcurrency: z
        .number()
        .int()
        .min(1)
        .max(4096)
        .nullable()
        .optional(),
      timerResolutionMs: z.number().positive().max(1000).optional(),
      crossOriginIsolated: z.boolean().optional(),
    })
    .optional(),
  rows: z
    .array(ResultRowSchema)
    .min(1)
    .max(LIMITS.maxAlgorithms * LIMITS.maxSizes),
})

export const ExperimentSchema = z
  .strictObject({
    schemaVersion: z.literal(EXPERIMENT_SCHEMA_VERSION),
    title: z.string().trim().max(120).optional(),
    datasetGeneratorVersion: z
      .number()
      .int()
      .refine(
        (v) => SUPPORTED_DATASET_GENERATOR_VERSIONS.includes(v),
        "지원하지 않는 데이터셋 생성기 버전입니다."
      ),
    algorithmVersion: z.number().int().min(1).max(1000),
    seed: z.number().int().min(0).max(UINT32_MAX),
    distribution: z.enum(DISTRIBUTIONS),
    sizes: z
      .array(z.number().int().min(LIMITS.minSize).max(MAX_DATASET_SIZE))
      .min(1)
      .max(LIMITS.maxSizes),
    algorithms: z.array(algorithmId).min(1).max(LIMITS.maxAlgorithms),
    repetitions: z
      .number()
      .int()
      .min(LIMITS.minRepetitions)
      .max(LIMITS.maxRepetitions),
    warmup: z.number().int().min(0).max(LIMITS.maxWarmup),
    visualization: z
      .strictObject({
        left: algorithmId,
        right: algorithmId,
        size: z
          .number()
          .int()
          .min(LIMITS.visualization.minSize)
          .max(LIMITS.visualization.maxSize),
      })
      .optional(),
    results: ResultsSchema.optional(),
  })
  .superRefine((exp, ctx) => {
    if (new Set(exp.sizes).size !== exp.sizes.length)
      ctx.addIssue({
        code: "custom",
        path: ["sizes"],
        message: "입력 크기가 중복되었습니다.",
      })
    if (new Set(exp.algorithms).size !== exp.algorithms.length)
      ctx.addIssue({
        code: "custom",
        path: ["algorithms"],
        message: "알고리즘이 중복되었습니다.",
      })
    const workload = assessWorkload(exp)
    if (workload.level === "blocked")
      ctx.addIssue({
        code: "custom",
        path: [],
        message: `작업량 제한 위반: ${workload.errors.join(" ")}`,
      })
    if (exp.results) {
      const seen = new Set<string>()
      for (const [index, row] of exp.results.rows.entries()) {
        const key = `${row.algorithm}:${row.size}`
        if (
          !exp.algorithms.includes(row.algorithm) ||
          !exp.sizes.includes(row.size) ||
          seen.has(key)
        )
          ctx.addIssue({
            code: "custom",
            path: ["results", "rows", index],
            message: "결과 행이 설정과 일치하지 않습니다.",
          })
        seen.add(key)
      }
    }
  })

export type Experiment = z.infer<typeof ExperimentSchema>
export type ExperimentResults = z.infer<typeof ResultsSchema>
export type ExperimentResultRow = z.infer<typeof ResultRowSchema>

/** JSON export envelope. */
export const EXPORT_FORMAT = "algolab-experiment"
export const ExportFileSchema = z.strictObject({
  format: z.literal(EXPORT_FORMAT),
  formatVersion: z.literal(1),
  exportedAt: z.iso.datetime(),
  experiment: z.unknown(),
})
