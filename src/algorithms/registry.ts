import { bubble } from "./bubble-sort"
import { heap } from "./heap-sort"
import { insertion } from "./insertion-sort"
import { merge } from "./merge-sort"
import { quick } from "./quick-sort"
import { selection } from "./selection-sort"
import { ALGORITHM_IDS, type AlgorithmId, type SortAlgorithm } from "./types"

/**
 * Version of the algorithm implementations as a whole. Bump when any algorithm's behavior or
 * operation-count semantics change, so shared results can be flagged as produced by a different implementation.
 */
export const ALGORITHM_IMPLEMENTATION_VERSION = 1

export const ALGORITHMS: Readonly<Record<AlgorithmId, SortAlgorithm>> = {
  bubble,
  selection,
  insertion,
  merge,
  quick,
  heap,
}

export const ALGORITHM_LIST: readonly SortAlgorithm[] = ALGORITHM_IDS.map(
  (id) => ALGORITHMS[id]
)

export function isAlgorithmId(value: string): value is AlgorithmId {
  return (ALGORITHM_IDS as readonly string[]).includes(value)
}

export function getAlgorithm(id: AlgorithmId): SortAlgorithm {
  return ALGORITHMS[id]
}
