/**
 * Core algorithm types. This module must stay independent of React, Jotai and the DOM.
 */

export const ALGORITHM_IDS = [
  "bubble",
  "selection",
  "insertion",
  "merge",
  "quick",
  "heap",
] as const

export type AlgorithmId = (typeof ALGORITHM_IDS)[number]

/** A mutable, indexable numeric array (plain arrays and typed arrays both qualify). */
export interface NumericArray {
  readonly length: number
  [index: number]: number
}

/**
 * Visualization / instrumentation events emitted by instrumented generators.
 *
 * Counting semantics (see docs/BENCHMARK_METHODOLOGY.md):
 * - `compare`: exactly one element-to-element (or element-to-pivot-value) comparison.
 * - `swap`: exchange of two main-array slots. Counts as 1 swap AND 2 array writes.
 * - `write`: assignment of a single value into the main array. Counts as 1 array write.
 * - `highlight`, `sorted`, `complete`: informational only; never counted.
 * Writes into auxiliary buffers (merge sort) and index arithmetic are not counted as array writes.
 *
 * `line` is a 0-based index into the algorithm's pseudocode lines.
 * Events are emitted *after* the operation has been applied to the array.
 */
export type SortEvent =
  | { type: "compare"; i: number; j: number; line: number }
  /** Comparison of a[i] against a stored value (e.g. a saved pivot / key). */
  | { type: "compareValue"; i: number; value: number; line: number }
  | { type: "swap"; i: number; j: number; line: number }
  | { type: "write"; i: number; value: number; line: number }
  | {
      type: "highlight"
      indices: readonly number[]
      /** Optional half-open active range [from, to). */
      range?: readonly [number, number]
      label: string
      line: number
    }
  | { type: "sorted"; indices: readonly number[]; line: number }
  | { type: "complete"; line: number }

export type SortEventType = SortEvent["type"]

export interface OperationCounts {
  comparisons: number
  swaps: number
  writes: number
}

export type PlainSort = (array: NumericArray) => void
export type InstrumentedSort = (
  array: NumericArray
) => Generator<SortEvent, void, void>

export interface ComplexityInfo {
  best: string
  average: string
  worst: string
  space: string
}

export type ComplexityClass = "quadratic" | "linearithmic"

export interface AlgorithmInfo {
  id: AlgorithmId
  name: string
  koreanName: string
  complexity: ComplexityInfo
  /** Used for workload estimation (worst realistic case). */
  workloadClass: ComplexityClass
  stable: boolean
  inPlace: boolean
  summary: string
  description: readonly string[]
  /** Pseudocode lines; instrumented events reference these by index. */
  pseudocode: readonly string[]
  useCases: readonly string[]
  limitations: readonly string[]
  implementationNotes: readonly string[]
}

export interface SortAlgorithm {
  info: AlgorithmInfo
  sort: PlainSort
  instrumented: InstrumentedSort
}
