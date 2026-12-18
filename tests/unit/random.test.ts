import { describe, expect, it } from "vitest"
import {
  DATASET_GENERATOR_VERSION,
  DISTRIBUTIONS,
  FEW_UNIQUE_COUNT,
  VALUE_RANGE,
  datasetFingerprint,
  generateDataset,
} from "@/lib/random/datasets"
import { deriveSeed, isValidSeed, mulberry32 } from "@/lib/random/prng"

describe("mulberry32", () => {
  it("matches the reference sequence (regression vector)", () => {
    const rng = mulberry32(42)
    const first = Array.from({ length: 5 }, () => rng.nextUint32())
    // Locked-in reference output of the documented algorithm. Changing it breaks shared links.
    expect(first).toMatchInlineSnapshot(`
      [
        2581720956,
        1925393290,
        3661312704,
        2876485805,
        750819978,
      ]
    `)
  })

  it("is deterministic and seed-sensitive", () => {
    const a = mulberry32(123)
    const b = mulberry32(123)
    const c = mulberry32(124)
    const sa = Array.from({ length: 100 }, () => a.nextUint32())
    expect(Array.from({ length: 100 }, () => b.nextUint32())).toEqual(sa)
    expect(Array.from({ length: 100 }, () => c.nextUint32())).not.toEqual(sa)
  })

  it("produces values in range", () => {
    const rng = mulberry32(7)
    for (let i = 0; i < 10_000; i++) {
      const f = rng.nextFloat()
      expect(f >= 0 && f < 1).toBe(true)
      const k = rng.nextInt(10)
      expect(Number.isInteger(k) && k >= 0 && k < 10).toBe(true)
    }
  })

  it("rejects invalid seeds", () => {
    expect(() => mulberry32(-1)).toThrow()
    expect(() => mulberry32(1.5)).toThrow()
    expect(() => mulberry32(2 ** 32)).toThrow()
    expect(isValidSeed(0xffffffff)).toBe(true)
  })

  it("deriveSeed is deterministic and order-sensitive", () => {
    expect(deriveSeed(1, 2, 3)).toBe(deriveSeed(1, 2, 3))
    expect(deriveSeed(1, 2, 3)).not.toBe(deriveSeed(3, 2, 1))
    expect(isValidSeed(deriveSeed(0xffffffff, 99))).toBe(true)
  })
})

describe("generateDataset", () => {
  it("is reproducible for identical parameters", () => {
    for (const distribution of DISTRIBUTIONS) {
      const a = generateDataset({ seed: 2024, distribution, size: 1000 })
      const b = generateDataset({
        seed: 2024,
        distribution,
        size: 1000,
        generatorVersion: DATASET_GENERATOR_VERSION,
      })
      expect(Array.from(a)).toEqual(Array.from(b))
    }
  })

  it("locks generator v1 output (fingerprints)", () => {
    const prints = Object.fromEntries(
      DISTRIBUTIONS.map((d) => [
        d,
        datasetFingerprint(
          generateDataset({ seed: 12345, distribution: d, size: 500 })
        ),
      ])
    )
    expect(prints).toMatchInlineSnapshot(`
      {
        "allEqual": "4c967dc5",
        "fewUnique": "5758e5b0",
        "nearlySorted": "1de338dc",
        "reversed": "ee223b34",
        "sorted": "d80d42eb",
        "uniform": "d05b18f0",
      }
    `)
  })

  it("follows the distribution rules", () => {
    const n = 2000
    const sorted = generateDataset({ seed: 1, distribution: "sorted", size: n })
    const reversed = generateDataset({
      seed: 1,
      distribution: "reversed",
      size: n,
    })
    const nearly = generateDataset({
      seed: 1,
      distribution: "nearlySorted",
      size: n,
    })
    const few = generateDataset({ seed: 1, distribution: "fewUnique", size: n })
    const equal = generateDataset({
      seed: 1,
      distribution: "allEqual",
      size: n,
    })
    const uniform = generateDataset({
      seed: 1,
      distribution: "uniform",
      size: n,
    })
    for (let i = 1; i < n; i++) {
      expect(sorted[i - 1]! <= sorted[i]!).toBe(true)
      expect(reversed[i - 1]! >= reversed[i]!).toBe(true)
    }
    let descents = 0
    for (let i = 1; i < n; i++) if (nearly[i - 1]! > nearly[i]!) descents++
    expect(descents).toBeGreaterThan(0)
    expect(descents).toBeLessThanOrEqual(2 * Math.floor(n / 20))
    expect(new Set(few).size).toBeLessThanOrEqual(FEW_UNIQUE_COUNT)
    expect(new Set(equal).size).toBe(1)
    expect(Math.min(...uniform)).toBeGreaterThanOrEqual(1)
    expect(Math.max(...uniform)).toBeLessThanOrEqual(VALUE_RANGE)
  })

  it("dataset for a given size does not depend on other sizes", () => {
    const a = generateDataset({ seed: 5, distribution: "uniform", size: 100 })
    const b = generateDataset({ seed: 5, distribution: "uniform", size: 200 })
    expect(Array.from(a)).not.toEqual(Array.from(b.subarray(0, 100)))
    expect(Array.from(a)).toEqual(
      Array.from(
        generateDataset({ seed: 5, distribution: "uniform", size: 100 })
      )
    )
  })

  it("handles edge sizes and rejects invalid input", () => {
    expect(
      generateDataset({ seed: 1, distribution: "nearlySorted", size: 0 })
    ).toHaveLength(0)
    expect(
      generateDataset({ seed: 1, distribution: "nearlySorted", size: 1 })
    ).toHaveLength(1)
    expect(() =>
      generateDataset({ seed: 1, distribution: "uniform", size: -1 })
    ).toThrow()
    expect(() =>
      generateDataset({
        seed: 1,
        distribution: "uniform",
        size: 10,
        generatorVersion: 99,
      })
    ).toThrow()
  })
})
