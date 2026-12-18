import { describe, expect, it } from "vitest"
import { countOperations } from "@/algorithms/instrumentation"
import { ALGORITHM_LIST } from "@/algorithms/registry"
import type { SortEvent } from "@/algorithms/types"
import { DISTRIBUTIONS, generateDataset } from "@/lib/random/datasets"
import { mulberry32 } from "@/lib/random/prng"

const reference = (input: readonly number[]) => [...input].sort((x, y) => x - y)

function randomArray(n: number, seed: number, lo = -1000, hi = 1000): number[] {
  const rng = mulberry32(seed)
  return Array.from({ length: n }, () => lo + rng.nextInt(hi - lo + 1))
}

const CASES: Record<string, number[]> = {
  empty: [],
  single: [42],
  two: [2, 1],
  duplicates: [3, 1, 3, 2, 1, 3, 2, 2, 1],
  negatives: [-5, 3, -1, 0, -100, 7, -5, 2],
  sorted: Array.from({ length: 50 }, (_, i) => i),
  reversed: Array.from({ length: 50 }, (_, i) => 50 - i),
  allEqual: Array.from({ length: 30 }, () => 7),
  random: randomArray(257, 1234),
  floats: [0.5, -0.25, 3.75, 1e-9, -1e9, 2.5],
}

/** Wraps an array in a Proxy counting element assignments (used to cross-check write counts). */
function writeCountingArray(source: readonly number[]): {
  array: number[]
  writes: () => number
} {
  let writes = 0
  const target = [...source]
  const array = new Proxy(target, {
    set(obj, prop, value: unknown, receiver) {
      if (typeof prop === "string" && /^\d+$/.test(prop)) writes++
      return Reflect.set(obj, prop, value, receiver)
    },
  })
  return { array, writes: () => writes }
}

describe.each(ALGORITHM_LIST.map((a) => [a.info.name, a] as const))(
  "%s",
  (_name, algorithm) => {
    it.each(Object.entries(CASES))("plain sort handles %s", (_label, input) => {
      const arr = [...input]
      algorithm.sort(arr)
      expect(arr).toEqual(reference(input))
    })

    it.each(Object.entries(CASES))(
      "instrumented sort handles %s",
      (_label, input) => {
        const arr = [...input]
        const events = [...algorithm.instrumented(arr)]
        expect(arr).toEqual(reference(input))
        expect(events.at(-1)?.type).toBe("complete")
        expect(events.filter((e) => e.type === "complete")).toHaveLength(1)
      }
    )

    it("sorts typed arrays from every distribution", () => {
      for (const distribution of DISTRIBUTIONS) {
        const data = generateDataset({ seed: 99, distribution, size: 300 })
        const expected = Array.from(data).sort((x, y) => x - y)
        const copy = data.slice()
        algorithm.sort(copy)
        expect(Array.from(copy)).toEqual(expected)
      }
    })

    it("plain and instrumented versions are behaviorally consistent", () => {
      for (const [seed, n] of [
        [1, 0],
        [2, 1],
        [3, 2],
        [4, 17],
        [5, 128],
        [6, 333],
      ] as const) {
        const input = randomArray(n, seed, -20, 20) // many duplicates
        const plain = writeCountingArray(input)
        algorithm.sort(plain.array)
        const instrumentedArr = [...input]
        const counts = countOperations(algorithm.instrumented, instrumentedArr)
        expect(instrumentedArr).toEqual([...plain.array])
        // Every main-array assignment in the plain version must be reflected by an event.
        expect(counts.writes).toBe(plain.writes())
      }
    })

    it("emits events with valid indices and pseudocode lines", () => {
      const input = randomArray(40, 77)
      const lines = algorithm.info.pseudocode.length
      const check = (i: number) => i >= 0 && i < input.length
      for (const ev of algorithm.instrumented([...input])) {
        expect(ev.line).toBeGreaterThanOrEqual(0)
        expect(ev.line).toBeLessThan(lines)
        if (ev.type === "compare" || ev.type === "swap")
          expect(check(ev.i) && check(ev.j)).toBe(true)
        if (ev.type === "write" || ev.type === "compareValue")
          expect(check(ev.i)).toBe(true)
      }
    })

    it("write events carry the value actually stored", () => {
      const arr = randomArray(60, 5)
      const gen = algorithm.instrumented(arr)
      for (const ev of gen as Iterable<SortEvent>) {
        if (ev.type === "write") expect(arr[ev.i]).toBe(ev.value)
      }
    })
  }
)

describe("operation count semantics", () => {
  const byId = Object.fromEntries(ALGORITHM_LIST.map((a) => [a.info.id, a]))
  it("selection sort always performs n(n-1)/2 comparisons", () => {
    for (const n of [0, 1, 2, 10, 50]) {
      const counts = countOperations(
        byId.selection!.instrumented,
        randomArray(n, n)
      )
      expect(counts.comparisons).toBe((n * Math.max(0, n - 1)) / 2)
    }
  })
  it("bubble and insertion sort are linear on sorted input", () => {
    const sorted = Array.from({ length: 100 }, (_, i) => i)
    expect(countOperations(byId.bubble!.instrumented, [...sorted])).toEqual({
      comparisons: 99,
      swaps: 0,
      writes: 0,
    })
    expect(countOperations(byId.insertion!.instrumented, [...sorted])).toEqual({
      comparisons: 99,
      swaps: 0,
      writes: 0,
    })
  })
  it("bubble sort swaps equal the inversion count", () => {
    const input = randomArray(80, 3)
    let inversions = 0
    for (let i = 0; i < input.length; i++)
      for (let j = i + 1; j < input.length; j++)
        if (input[i]! > input[j]!) inversions++
    expect(countOperations(byId.bubble!.instrumented, input).swaps).toBe(
      inversions
    )
  })
  it("swap counts as two writes", () => {
    const counts = countOperations(byId.heap!.instrumented, randomArray(64, 8))
    expect(counts.writes).toBe(counts.swaps * 2)
  })
})

describe("quick sort robustness", () => {
  it("sorts large pathological inputs without stack overflow", () => {
    const n = 200_000
    for (const distribution of [
      "sorted",
      "reversed",
      "allEqual",
      "fewUnique",
    ] as const) {
      const data = generateDataset({ seed: 1, distribution, size: n })
      ALGORITHM_LIST.find((a) => a.info.id === "quick")!.sort(data)
      for (let i = 1; i < n; i++)
        if (data[i - 1]! > data[i]!)
          throw new Error(`unsorted at ${i} (${distribution})`)
    }
  })
})
