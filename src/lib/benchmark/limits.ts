import { ALGORITHMS } from "@/algorithms/registry"
import type { AlgorithmId, ComplexityClass } from "@/algorithms/types"
import { MAX_DATASET_SIZE } from "@/lib/random/datasets"

/**
 * Conservative workload limits. These apply to locally configured AND imported experiments.
 * See docs/BENCHMARK_METHODOLOGY.md for the rationale.
 */
export const LIMITS = {
  maxAlgorithms: 6,
  maxSizes: 12,
  minSize: 1,
  maxSizeByClass: {
    quadratic: 20_000,
    linearithmic: MAX_DATASET_SIZE,
  } satisfies Record<ComplexityClass, number>,
  /** Above these sizes operation counting (instrumented generator run) is skipped. */
  maxCountingSizeByClass: {
    quadratic: 5_000,
    linearithmic: 200_000,
  } satisfies Record<ComplexityClass, number>,
  minRepetitions: 1,
  maxRepetitions: 50,
  maxWarmup: 10,
  /** Estimated abstract operations above which the user must confirm. */
  warnWork: 5e8,
  /** Hard cap on estimated abstract operations. */
  maxWork: 6e9,
  /** Maximum total elements held in timing batch buffers. */
  maxBatchElements: 2_000_000,
  maxBatchSize: 1000,
  visualization: { minSize: 4, maxSize: 128 },
} as const

/** Relative cost of an instrumented (generator) run vs a plain run, used for estimates only. */
const COUNTING_COST_FACTOR = 12

export function estimatedOps(cls: ComplexityClass, n: number): number {
  if (n < 2) return n
  return cls === "quadratic" ? (n * (n - 1)) / 2 : n * Math.log2(n)
}

export interface WorkloadInput {
  algorithms: readonly AlgorithmId[]
  sizes: readonly number[]
  repetitions: number
  warmup: number
}

export interface WorkloadAssessment {
  /** Estimated abstract operations (not a time prediction). */
  estimatedWork: number
  level: "ok" | "warn" | "blocked"
  errors: string[]
  warnings: string[]
  /** (algorithm, size) pairs where operation counting will be skipped. */
  countingSkipped: { algorithm: AlgorithmId; size: number }[]
}

export function countingEnabled(algorithm: AlgorithmId, size: number): boolean {
  return (
    size <=
    LIMITS.maxCountingSizeByClass[ALGORITHMS[algorithm].info.workloadClass]
  )
}

export function assessWorkload(input: WorkloadInput): WorkloadAssessment {
  const errors: string[] = []
  const warnings: string[] = []
  const countingSkipped: WorkloadAssessment["countingSkipped"] = []
  const { algorithms, sizes, repetitions, warmup } = input

  if (algorithms.length === 0) errors.push("알고리즘을 하나 이상 선택하세요.")
  if (algorithms.length > LIMITS.maxAlgorithms)
    errors.push(
      `알고리즘은 최대 ${LIMITS.maxAlgorithms}개까지 선택할 수 있습니다.`
    )
  if (new Set(algorithms).size !== algorithms.length)
    errors.push("알고리즘이 중복되었습니다.")
  if (sizes.length === 0) errors.push("입력 크기를 하나 이상 지정하세요.")
  if (sizes.length > LIMITS.maxSizes)
    errors.push(`입력 크기는 최대 ${LIMITS.maxSizes}개까지 지정할 수 있습니다.`)
  if (new Set(sizes).size !== sizes.length)
    errors.push("입력 크기가 중복되었습니다.")
  if (
    !Number.isInteger(repetitions) ||
    repetitions < LIMITS.minRepetitions ||
    repetitions > LIMITS.maxRepetitions
  )
    errors.push(
      `반복 횟수는 ${LIMITS.minRepetitions}~${LIMITS.maxRepetitions} 사이의 정수여야 합니다.`
    )
  if (!Number.isInteger(warmup) || warmup < 0 || warmup > LIMITS.maxWarmup)
    errors.push(`워밍업 횟수는 0~${LIMITS.maxWarmup} 사이의 정수여야 합니다.`)

  let work = 0
  let heavy = false
  for (const size of sizes) {
    if (
      !Number.isInteger(size) ||
      size < LIMITS.minSize ||
      size > MAX_DATASET_SIZE
    ) {
      errors.push(
        `입력 크기 ${size}은(는) 허용 범위(${LIMITS.minSize}~${MAX_DATASET_SIZE.toLocaleString()})를 벗어났습니다.`
      )
      continue
    }
    for (const id of algorithms) {
      const algo = ALGORITHMS[id]
      if (!algo) continue
      const cls = algo.info.workloadClass
      if (size > LIMITS.maxSizeByClass[cls]) {
        errors.push(
          `${algo.info.name}은(는) O(n²) 알고리즘이라 입력 크기를 ${LIMITS.maxSizeByClass[cls].toLocaleString()} 이하로 제한합니다 (요청: ${size.toLocaleString()}).`
        )
        continue
      }
      const ops = estimatedOps(cls, size)
      // +1 for the calibration run.
      work += ops * (repetitions + warmup + 1)
      if (countingEnabled(id, size)) work += ops * COUNTING_COST_FACTOR
      else countingSkipped.push({ algorithm: id, size })
    }
  }

  if (work > LIMITS.maxWork)
    errors.push(
      `예상 작업량(약 ${formatWork(work)} 연산)이 상한(${formatWork(LIMITS.maxWork)})을 초과합니다. 크기·반복 횟수·알고리즘 수를 줄이세요.`
    )
  else if (work > LIMITS.warnWork) {
    heavy = true
    warnings.push(
      `예상 작업량이 약 ${formatWork(work)} 연산으로 큽니다. 기기에 따라 수십 초 이상 걸릴 수 있습니다.`
    )
  }
  if (countingSkipped.length > 0)
    warnings.push(
      "일부 (알고리즘, 크기) 조합은 연산 횟수 계측 한도를 넘어 시간만 측정합니다."
    )

  return {
    estimatedWork: work,
    level: errors.length > 0 ? "blocked" : heavy ? "warn" : "ok",
    errors,
    warnings,
    countingSkipped,
  }
}

export function formatWork(value: number): string {
  if (value >= 1e9) return `${(value / 1e9).toFixed(1)}×10⁹`
  if (value >= 1e6) return `${(value / 1e6).toFixed(1)}×10⁶`
  return Math.round(value).toLocaleString()
}

export function isValidVisualizationSize(n: number): boolean {
  return (
    Number.isInteger(n) &&
    n >= LIMITS.visualization.minSize &&
    n <= LIMITS.visualization.maxSize
  )
}
