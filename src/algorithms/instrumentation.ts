import type {
  InstrumentedSort,
  NumericArray,
  OperationCounts,
  SortEvent,
} from "./types"

export function emptyCounts(): OperationCounts {
  return { comparisons: 0, swaps: 0, writes: 0 }
}

/** Applies the counting semantics documented on {@link SortEvent} to a single event. */
export function accumulateEvent(
  counts: OperationCounts,
  event: SortEvent
): void {
  switch (event.type) {
    case "compare":
    case "compareValue":
      counts.comparisons++
      break
    case "swap":
      counts.swaps++
      counts.writes += 2
      break
    case "write":
      counts.writes++
      break
    default:
      break
  }
}

/** Runs an instrumented sort to completion (mutating `array`) and returns its operation counts. */
export function countOperations(
  sort: InstrumentedSort,
  array: NumericArray
): OperationCounts {
  const counts = emptyCounts()
  for (const event of sort(array)) accumulateEvent(counts, event)
  return counts
}
