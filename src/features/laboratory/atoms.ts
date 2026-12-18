import { atom } from "jotai"
import type { AlgorithmId } from "@/algorithms/types"
import { assessWorkload } from "@/lib/benchmark/limits"
import type {
  BenchmarkConfig,
  BenchmarkProgress,
  BenchmarkResult,
} from "@/lib/benchmark/types"
import {
  DATASET_GENERATOR_VERSION,
  type Distribution,
} from "@/lib/random/datasets"
import { buildExperiment } from "@/lib/serialization/experiment"
import type { Experiment } from "@/lib/serialization/schema"
import type { PlaybackStatus } from "@/lib/visualization/playback"

/* ------------------------------------------------------------------ */
/* Shared dataset parameters (used by both visualization and benchmark) */
/* ------------------------------------------------------------------ */

export const DEFAULT_SEED = 20261218
export const seedAtom = atom(DEFAULT_SEED)
export const distributionAtom = atom<Distribution>("uniform")

/* ------------------------------ Visualization ------------------------------ */

export const vizLeftAtom = atom<AlgorithmId>("insertion")
export const vizRightAtom = atom<AlgorithmId>("quick")
export const vizSizeAtom = atom(40)
/** Logical steps per second. */
export const playbackSpeedAtom = atom(40)

export interface VisualizationConfig {
  readonly left: AlgorithmId
  readonly right: AlgorithmId
  readonly size: number
  readonly seed: number
  readonly distribution: Distribution
  readonly datasetGeneratorVersion: number
}

export const visualizationConfigAtom = atom<VisualizationConfig>((get) => ({
  left: get(vizLeftAtom),
  right: get(vizRightAtom),
  size: get(vizSizeAtom),
  seed: get(seedAtom),
  distribution: get(distributionAtom),
  datasetGeneratorVersion: DATASET_GENERATOR_VERSION,
}))

export interface VisualizationSession {
  readonly id: number
  readonly config: VisualizationConfig
}

/** Immutable snapshot the current playback is built from. Changing config atoms does not touch it. */
export const vizSessionAtom = atom<VisualizationSession | null>(null)
/** Mirrors PlaybackController status transitions only (never per-frame data). */
export const playbackStatusAtom = atom<PlaybackStatus>("idle")

let sessionCounter = 0
/** Captures the current configuration as a new immutable visualization session. */
export const loadVisualizationAtom = atom(null, (get, set) => {
  const session: VisualizationSession = {
    id: ++sessionCounter,
    config: Object.freeze({ ...get(visualizationConfigAtom) }),
  }
  set(vizSessionAtom, session)
  set(playbackStatusAtom, "idle")
  return session
})

export const vizConfigDirtyAtom = atom((get) => {
  const session = get(vizSessionAtom)
  if (!session) return false
  const current = get(visualizationConfigAtom)
  return (Object.keys(current) as (keyof VisualizationConfig)[]).some(
    (k) => current[k] !== session.config[k]
  )
})

/* -------------------------------- Benchmark -------------------------------- */

export const benchAlgorithmsAtom = atom<AlgorithmId[]>([
  "insertion",
  "merge",
  "quick",
  "heap",
])
export const benchSizesAtom = atom<number[]>([500, 1000, 2000, 4000])
export const repetitionsAtom = atom(10)
export const warmupAtom = atom(2)

export const benchmarkConfigAtom = atom<BenchmarkConfig>((get) => ({
  algorithms: get(benchAlgorithmsAtom),
  sizes: [...get(benchSizesAtom)].sort((a, b) => a - b),
  distribution: get(distributionAtom),
  seed: get(seedAtom),
  repetitions: get(repetitionsAtom),
  warmup: get(warmupAtom),
  datasetGeneratorVersion: DATASET_GENERATOR_VERSION,
}))

export const workloadAtom = atom((get) =>
  assessWorkload(get(benchmarkConfigAtom))
)

export type BenchmarkRunState =
  | { status: "idle" }
  | {
      status: "running"
      config: BenchmarkConfig
      progress: BenchmarkProgress | null
      startedAt: number
    }
  | { status: "completed"; config: BenchmarkConfig; result: BenchmarkResult }
  | {
      status: "cancelled"
      config: BenchmarkConfig
      progress: BenchmarkProgress | null
    }
  | { status: "error"; config: BenchmarkConfig; message: string }

export const benchmarkRunAtom = atom<BenchmarkRunState>({ status: "idle" })

/** Most recent successful local measurement (kept even if a later run is cancelled). */
export const latestResultAtom = atom<BenchmarkResult | null>(null)

/** Freezes the current benchmark config as the run snapshot and marks the run as started. */
export const beginBenchmarkAtom = atom(
  null,
  (get, set): BenchmarkConfig | null => {
    if (get(benchmarkRunAtom).status === "running") return null
    if (get(workloadAtom).level === "blocked") return null
    const snapshot = deepFreeze(structuredClone(get(benchmarkConfigAtom)))
    set(benchmarkRunAtom, {
      status: "running",
      config: snapshot,
      progress: null,
      startedAt: Date.now(),
    })
    return snapshot
  }
)

export const benchmarkProgressAtom = atom(
  null,
  (get, set, progress: BenchmarkProgress) => {
    const state = get(benchmarkRunAtom)
    if (state.status !== "running") return
    set(benchmarkRunAtom, { ...state, progress })
  }
)

export const completeBenchmarkAtom = atom(
  null,
  (get, set, result: BenchmarkResult) => {
    const state = get(benchmarkRunAtom)
    if (state.status !== "running") return
    set(benchmarkRunAtom, { status: "completed", config: state.config, result })
    set(latestResultAtom, result)
  }
)

export const cancelBenchmarkAtom = atom(null, (get, set) => {
  const state = get(benchmarkRunAtom)
  if (state.status !== "running") return
  set(benchmarkRunAtom, {
    status: "cancelled",
    config: state.config,
    progress: state.progress,
  })
})

export const failBenchmarkAtom = atom(null, (get, set, message: string) => {
  const state = get(benchmarkRunAtom)
  if (state.status !== "running") return
  set(benchmarkRunAtom, { status: "error", config: state.config, message })
})

/* ---------------------------- Import / sharing ---------------------------- */

export type ImportSource = "url" | "history" | "file"

export interface ImportedExperiment {
  readonly experiment: Experiment
  readonly source: ImportSource
  readonly importedAt: number
}

/** Imported experiment (its results are shown separately from new local measurements). */
export const importedExperimentAtom = atom<ImportedExperiment | null>(null)

/**
 * Coordinated restore of a *validated* experiment. Restores configuration only; never starts a run.
 */
export const applyExperimentAtom = atom(
  null,
  (get, set, experiment: Experiment, source: ImportSource) => {
    if (get(benchmarkRunAtom).status === "running") return false
    set(seedAtom, experiment.seed)
    set(distributionAtom, experiment.distribution)
    set(benchAlgorithmsAtom, [...experiment.algorithms])
    set(
      benchSizesAtom,
      [...experiment.sizes].sort((a, b) => a - b)
    )
    set(repetitionsAtom, experiment.repetitions)
    set(warmupAtom, experiment.warmup)
    if (experiment.visualization) {
      set(vizLeftAtom, experiment.visualization.left)
      set(vizRightAtom, experiment.visualization.right)
      set(vizSizeAtom, experiment.visualization.size)
    }
    set(importedExperimentAtom, { experiment, source, importedAt: Date.now() })
    return true
  }
)

export const dismissImportedAtom = atom(null, (_get, set) =>
  set(importedExperimentAtom, null)
)

/** Experiment built from the current configuration plus the latest local result, if it matches. */
export const currentExperimentAtom = atom((get) => {
  const config = get(benchmarkConfigAtom)
  const latest = get(latestResultAtom)
  const v = get(visualizationConfigAtom)
  const matches = latest !== null && sameConfig(latest.config, config)
  return {
    experiment: buildExperiment({
      config,
      visualization: { left: v.left, right: v.right, size: v.size },
      result: matches ? latest : null,
      includeSamples: true,
    }),
    hasResults: matches,
  }
})

export function sameConfig(a: BenchmarkConfig, b: BenchmarkConfig): boolean {
  return (
    a.seed === b.seed &&
    a.distribution === b.distribution &&
    a.repetitions === b.repetitions &&
    a.warmup === b.warmup &&
    a.datasetGeneratorVersion === b.datasetGeneratorVersion &&
    a.algorithms.length === b.algorithms.length &&
    a.algorithms.every((x, i) => x === b.algorithms[i]) &&
    a.sizes.length === b.sizes.length &&
    a.sizes.every((x, i) => x === b.sizes[i])
  )
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object") {
    for (const v of Object.values(value)) deepFreeze(v)
    Object.freeze(value)
  }
  return value
}
