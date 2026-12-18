import { deriveSeed, mulberry32 } from "./prng"

/**
 * Dataset generator. Bump this whenever ANY generated output could change, so old share links keep their meaning
 * (old versions are rejected rather than silently reinterpreted).
 */
export const DATASET_GENERATOR_VERSION = 1
export const SUPPORTED_DATASET_GENERATOR_VERSIONS: readonly number[] = [1]

export const DISTRIBUTIONS = [
  "uniform",
  "sorted",
  "reversed",
  "nearlySorted",
  "fewUnique",
  "allEqual",
] as const

export type Distribution = (typeof DISTRIBUTIONS)[number]

export const DISTRIBUTION_LABELS: Record<Distribution, string> = {
  uniform: "균등 무작위",
  sorted: "이미 정렬됨",
  reversed: "역순 정렬",
  nearlySorted: "거의 정렬됨",
  fewUnique: "적은 고유값",
  allEqual: "모두 같음",
}

/** Values are integers in [1, VALUE_RANGE]. */
export const VALUE_RANGE = 1_000_000
export const FEW_UNIQUE_COUNT = 8
export const ALL_EQUAL_VALUE = 500_000

/** Stable numeric code per distribution, mixed into the derived seed. Never reorder. */
const DISTRIBUTION_CODE: Record<Distribution, number> = {
  uniform: 1,
  sorted: 2,
  reversed: 3,
  nearlySorted: 4,
  fewUnique: 5,
  allEqual: 6,
}

export interface DatasetParams {
  seed: number
  distribution: Distribution
  size: number
  generatorVersion?: number
}

export const MAX_DATASET_SIZE = 1_000_000

/**
 * Generator v1 rules (all randomness from Mulberry32 seeded with
 * deriveSeed(seed, distributionCode, size)):
 * - uniform:      a[i] = 1 + nextInt(VALUE_RANGE)
 * - sorted:       uniform values, then sorted ascending
 * - reversed:     uniform values, then sorted descending
 * - nearlySorted: sorted ascending, then max(1, floor(n/20)) swaps; each swaps index i = nextInt(n)
 *                 with j = min(n-1, i + 1 + nextInt(10)) (local perturbation). Skipped when n < 2.
 * - fewUnique:    a[i] = (1 + nextInt(8)) * 125000
 * - allEqual:     a[i] = 500000 (no randomness consumed)
 */
export function generateDataset(params: DatasetParams): Int32Array {
  const { seed, distribution, size } = params
  const version = params.generatorVersion ?? DATASET_GENERATOR_VERSION
  if (!SUPPORTED_DATASET_GENERATOR_VERSIONS.includes(version)) {
    throw new RangeError(`Unsupported dataset generator version ${version}`)
  }
  if (!Number.isInteger(size) || size < 0 || size > MAX_DATASET_SIZE) {
    throw new RangeError(`Invalid dataset size ${size}`)
  }
  const rng = mulberry32(
    deriveSeed(seed, DISTRIBUTION_CODE[distribution], size)
  )
  const out = new Int32Array(size)

  switch (distribution) {
    case "uniform":
      for (let i = 0; i < size; i++) out[i] = 1 + rng.nextInt(VALUE_RANGE)
      break
    case "sorted":
    case "reversed":
    case "nearlySorted": {
      for (let i = 0; i < size; i++) out[i] = 1 + rng.nextInt(VALUE_RANGE)
      out.sort() // Int32Array#sort is numeric and fully deterministic for integers
      if (distribution === "reversed") out.reverse()
      if (distribution === "nearlySorted" && size >= 2) {
        const swaps = Math.max(1, Math.floor(size / 20))
        for (let k = 0; k < swaps; k++) {
          const i = rng.nextInt(size)
          const j = Math.min(size - 1, i + 1 + rng.nextInt(10))
          const tmp = out[i]
          out[i] = out[j]
          out[j] = tmp
        }
      }
      break
    }
    case "fewUnique": {
      const step = VALUE_RANGE / FEW_UNIQUE_COUNT
      for (let i = 0; i < size; i++)
        out[i] = (1 + rng.nextInt(FEW_UNIQUE_COUNT)) * step
      break
    }
    case "allEqual":
      out.fill(ALL_EQUAL_VALUE)
      break
  }
  return out
}

/** FNV-1a fingerprint of a dataset; handy for showing that two runs used identical input. */
export function datasetFingerprint(data: ArrayLike<number>): string {
  let h = 0x811c9dc5
  for (let i = 0; i < data.length; i++) {
    let v = data[i] | 0
    for (let b = 0; b < 4; b++) {
      h ^= v & 0xff
      h = Math.imul(h, 0x01000193)
      v >>>= 8
    }
  }
  return (h >>> 0).toString(16).padStart(8, "0")
}
