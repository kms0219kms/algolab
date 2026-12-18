import { describe, expect, it } from "vitest"
import { countOperations } from "@/algorithms/instrumentation"
import { ALGORITHMS } from "@/algorithms/registry"
import { runBenchmark, totalSteps } from "@/lib/benchmark/engine"
import { LIMITS, assessWorkload, countingEnabled } from "@/lib/benchmark/limits"
import type { BenchmarkConfig, BenchmarkProgress } from "@/lib/benchmark/types"
import { generateDataset } from "@/lib/random/datasets"
import { quantileSorted, summarize } from "@/lib/statistics/descriptive"

describe("statistics", () => {
  it("summarizes samples", () => {
    const s = summarize([4, 1, 3, 2, 5])
    expect(s.count).toBe(5)
    expect(s.mean).toBe(3)
    expect(s.median).toBe(3)
    expect(s.min).toBe(1)
    expect(s.max).toBe(5)
    expect(s.p25).toBe(2)
    expect(s.p75).toBe(4)
    expect(s.iqr).toBe(2)
    expect(s.stdDev).toBeCloseTo(Math.sqrt(2.5), 12)
    expect(s.cv).toBeCloseTo(Math.sqrt(2.5) / 3, 12)
  })
  it("interpolates quantiles (type 7)", () => {
    expect(quantileSorted([1, 2, 3, 4], 0.5)).toBe(2.5)
    expect(quantileSorted([10, 20], 0.25)).toBe(12.5)
    expect(quantileSorted([7], 0.9)).toBe(7)
  })
  it("handles degenerate inputs", () => {
    expect(summarize([]).count).toBe(0)
    expect(Number.isNaN(summarize([]).mean)).toBe(true)
    expect(summarize([2]).stdDev).toBe(0)
    expect(summarize([0, 0]).cv).toBe(0)
  })
})

describe("workload limits", () => {
  const base = {
    algorithms: ["merge", "quick"] as const,
    sizes: [1000, 10_000],
    repetitions: 5,
    warmup: 1,
  }
  it("accepts a modest experiment", () => {
    const a = assessWorkload({ ...base, algorithms: [...base.algorithms] })
    expect(a.level).toBe("ok")
    expect(a.errors).toEqual([])
  })
  it("caps quadratic algorithm sizes", () => {
    const a = assessWorkload({
      ...base,
      algorithms: ["bubble"],
      sizes: [LIMITS.maxSizeByClass.quadratic + 1],
    })
    expect(a.level).toBe("blocked")
  })
  it("blocks excessive total work and warns on heavy work", () => {
    const heavy = assessWorkload({
      algorithms: ["bubble", "selection", "insertion"],
      sizes: [20_000],
      repetitions: 50,
      warmup: 10,
    })
    expect(heavy.level).toBe("blocked")
    const warn = assessWorkload({
      algorithms: ["bubble"],
      sizes: [10_000],
      repetitions: 10,
      warmup: 2,
    })
    expect(warn.level).toBe("warn")
  })
  it("rejects invalid parameters", () => {
    expect(assessWorkload({ ...base, algorithms: [], sizes: [10] }).level).toBe(
      "blocked"
    )
    expect(
      assessWorkload({ ...base, algorithms: ["merge"], sizes: [10, 10] }).level
    ).toBe("blocked")
    expect(
      assessWorkload({ ...base, algorithms: ["merge"], repetitions: 0 }).level
    ).toBe("blocked")
    expect(
      assessWorkload({ ...base, algorithms: ["merge"], repetitions: 51 }).level
    ).toBe("blocked")
    expect(
      assessWorkload({ ...base, algorithms: ["merge"], warmup: 11 }).level
    ).toBe("blocked")
    expect(
      assessWorkload({
        ...base,
        algorithms: ["merge"],
        sizes: Array.from({ length: 13 }, (_, i) => i + 1),
      }).level
    ).toBe("blocked")
    expect(
      assessWorkload({ ...base, algorithms: ["merge"], sizes: [0] }).level
    ).toBe("blocked")
    expect(
      assessWorkload({ ...base, algorithms: ["merge"], sizes: [1.5] }).level
    ).toBe("blocked")
  })
  it("reports skipped operation counting above the counting limit", () => {
    const n = LIMITS.maxCountingSizeByClass.quadratic + 1
    expect(countingEnabled("insertion", n)).toBe(false)
    const a = assessWorkload({
      algorithms: ["insertion"],
      sizes: [n],
      repetitions: 1,
      warmup: 0,
    })
    expect(a.countingSkipped).toEqual([{ algorithm: "insertion", size: n }])
  })
})

describe("benchmark engine", () => {
  const config: BenchmarkConfig = {
    algorithms: ["insertion", "merge", "quick"],
    sizes: [200, 50],
    distribution: "uniform",
    seed: 7,
    repetitions: 3,
    warmup: 1,
    datasetGeneratorVersion: 1,
  }

  it("produces one verified row per (algorithm, size) with deterministic counts", () => {
    const progress: BenchmarkProgress[] = []
    const result = runBenchmark(config, {
      now: () => performance.now(),
      onProgress: (p) => progress.push(p),
      environment: {
        userAgent: "test",
        hardwareConcurrency: 1,
        crossOriginIsolated: false,
      },
    })
    expect(result.rows).toHaveLength(6)
    expect(result.rows.map((r) => r.size)).toEqual([50, 50, 50, 200, 200, 200])
    for (const row of result.rows) {
      expect(row.verified).toBe(true)
      expect(row.samplesMs).toHaveLength(3)
      expect(row.samplesMs.every((s) => s >= 0)).toBe(true)
      expect(row.batchSize).toBeGreaterThanOrEqual(1)
      const expected = countOperations(
        ALGORITHMS[row.algorithm].instrumented,
        generateDataset({ seed: 7, distribution: "uniform", size: row.size })
      )
      expect(row.counts).toEqual(expected)
    }
    // Same dataset for every algorithm at a given size.
    const prints = new Set(
      result.rows.filter((r) => r.size === 50).map((r) => r.datasetFingerprint)
    )
    expect(prints.size).toBe(1)
    expect(progress.at(-1)?.phase).toBe("done")
    expect(progress.at(-1)?.completedSteps).toBe(totalSteps(config))
  })

  it("flags measurements near timer resolution as low confidence (coarse fake clock)", () => {
    let t = 0
    // A clock with 5 ms granularity that only advances when read: every batch looks ~0 or 5 ms.
    const now = () => (t += 0.001) - ((t += 0.001) % 5)
    const result = runBenchmark(
      { ...config, sizes: [10], algorithms: ["merge"] },
      {
        now,
        environment: {
          userAgent: "test",
          hardwareConcurrency: 1,
          crossOriginIsolated: false,
        },
      }
    )
    expect(result.rows[0]?.lowConfidence).toBe(true)
  })
})
