import { createStore } from "jotai"
import { describe, expect, it } from "vitest"
import {
  applyExperimentAtom,
  beginBenchmarkAtom,
  benchAlgorithmsAtom,
  benchSizesAtom,
  benchmarkConfigAtom,
  benchmarkProgressAtom,
  benchmarkRunAtom,
  cancelBenchmarkAtom,
  completeBenchmarkAtom,
  currentExperimentAtom,
  distributionAtom,
  importedExperimentAtom,
  latestResultAtom,
  loadVisualizationAtom,
  repetitionsAtom,
  seedAtom,
  vizConfigDirtyAtom,
  vizLeftAtom,
  vizSessionAtom,
  vizSizeAtom,
  workloadAtom,
} from "@/features/laboratory/atoms"
import { runBenchmark } from "@/lib/benchmark/engine"
import { buildExperiment } from "@/lib/serialization/experiment"
import {
  decodeExperiment,
  encodeExperiment,
} from "@/lib/serialization/fragment"

const env = {
  userAgent: "vitest",
  hardwareConcurrency: 1,
  crossOriginIsolated: false,
}

describe("laboratory atoms", () => {
  it("derives a sorted benchmark config and a workload assessment", () => {
    const store = createStore()
    store.set(benchSizesAtom, [300, 100, 200])
    store.set(benchAlgorithmsAtom, ["merge"])
    expect(store.get(benchmarkConfigAtom).sizes).toEqual([100, 200, 300])
    expect(store.get(workloadAtom).level).toBe("ok")
    store.set(benchAlgorithmsAtom, ["bubble"])
    store.set(benchSizesAtom, [100_000])
    expect(store.get(workloadAtom).level).toBe("blocked")
  })

  it("benchmark snapshot is isolated from later configuration changes", () => {
    const store = createStore()
    store.set(benchAlgorithmsAtom, ["merge", "quick"])
    const snapshot = store.set(beginBenchmarkAtom)
    expect(snapshot).not.toBeNull()
    store.set(seedAtom, 999)
    store.set(benchAlgorithmsAtom, ["heap"])
    store.set(repetitionsAtom, 3)
    const state = store.get(benchmarkRunAtom)
    expect(state.status).toBe("running")
    if (state.status !== "running") throw new Error("unreachable")
    expect(state.config.seed).not.toBe(999)
    expect(state.config.algorithms).toEqual(["merge", "quick"])
    expect(Object.isFrozen(state.config)).toBe(true)
    expect(Object.isFrozen(state.config.algorithms)).toBe(true)
    // A second start while running is refused.
    expect(store.set(beginBenchmarkAtom)).toBeNull()
  })

  it("refuses to start a blocked benchmark", () => {
    const store = createStore()
    store.set(benchAlgorithmsAtom, [])
    expect(store.set(beginBenchmarkAtom)).toBeNull()
    expect(store.get(benchmarkRunAtom).status).toBe("idle")
  })

  it("transitions running → completed / cancelled and ignores stale updates", () => {
    const store = createStore()
    store.set(benchAlgorithmsAtom, ["merge"])
    store.set(benchSizesAtom, [50])
    store.set(repetitionsAtom, 2)
    const config = store.set(beginBenchmarkAtom)!
    store.set(benchmarkProgressAtom, {
      completedSteps: 1,
      totalSteps: 4,
      algorithm: "merge",
      size: 50,
      phase: "measure",
    })
    const result = runBenchmark(config, {
      now: () => performance.now(),
      environment: env,
    })
    store.set(completeBenchmarkAtom, result)
    expect(store.get(benchmarkRunAtom).status).toBe("completed")
    expect(store.get(latestResultAtom)).toBe(result)
    // stale progress after completion is ignored
    store.set(benchmarkProgressAtom, {
      completedSteps: 2,
      totalSteps: 4,
      algorithm: "merge",
      size: 50,
      phase: "measure",
    })
    expect(store.get(benchmarkRunAtom).status).toBe("completed")
    expect(store.get(currentExperimentAtom).hasResults).toBe(true)

    store.set(beginBenchmarkAtom)
    store.set(cancelBenchmarkAtom)
    expect(store.get(benchmarkRunAtom).status).toBe("cancelled")
    expect(store.get(latestResultAtom)).toBe(result) // previous result kept

    store.set(seedAtom, 1) // config no longer matches the latest result
    expect(store.get(currentExperimentAtom).hasResults).toBe(false)
  })

  it("visualization session is an immutable snapshot", () => {
    const store = createStore()
    const session = store.set(loadVisualizationAtom)
    expect(store.get(vizConfigDirtyAtom)).toBe(false)
    store.set(vizSizeAtom, 100)
    store.set(vizLeftAtom, "heap")
    expect(store.get(vizSessionAtom)).toBe(session)
    expect(store.get(vizSessionAtom)?.config.size).toBe(session.config.size)
    expect(store.get(vizConfigDirtyAtom)).toBe(true)
    expect(Reflect.set(session.config, "size", 5)).toBe(false)
  })

  it("restores a validated imported experiment without running it", async () => {
    const store = createStore()
    const source = buildExperiment({
      config: {
        algorithms: ["heap", "selection"],
        sizes: [64, 32],
        distribution: "reversed",
        seed: 123456,
        repetitions: 7,
        warmup: 3,
        datasetGeneratorVersion: 1,
      },
      visualization: { left: "heap", right: "selection", size: 64 },
    })
    const decoded = await decodeExperiment(await encodeExperiment(source))
    expect(store.set(applyExperimentAtom, decoded, "url")).toBe(true)
    expect(store.get(seedAtom)).toBe(123456)
    expect(store.get(distributionAtom)).toBe("reversed")
    expect(store.get(benchAlgorithmsAtom)).toEqual(["heap", "selection"])
    expect(store.get(benchSizesAtom)).toEqual([32, 64])
    expect(store.get(repetitionsAtom)).toBe(7)
    expect(store.get(vizLeftAtom)).toBe("heap")
    expect(store.get(vizSizeAtom)).toBe(64)
    expect(store.get(importedExperimentAtom)?.source).toBe("url")
    expect(store.get(benchmarkRunAtom).status).toBe("idle") // never auto-run
  })

  it("does not apply imports while a benchmark is running", () => {
    const store = createStore()
    store.set(benchAlgorithmsAtom, ["merge"])
    store.set(beginBenchmarkAtom)
    const exp = buildExperiment({
      config: { ...store.get(benchmarkConfigAtom), seed: 5 },
    })
    expect(store.set(applyExperimentAtom, exp, "file")).toBe(false)
    expect(store.get(seedAtom)).not.toBe(5)
  })
})
