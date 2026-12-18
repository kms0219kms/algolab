import type {
  BenchmarkConfig,
  BenchmarkProgress,
  BenchmarkResult,
} from "./types"

/** Main thread → worker */
export type WorkerRequest = {
  type: "run"
  runId: number
  config: BenchmarkConfig
}

/** Worker → main thread */
export type WorkerResponse =
  | { type: "progress"; runId: number; progress: BenchmarkProgress }
  | { type: "result"; runId: number; result: BenchmarkResult }
  | { type: "error"; runId: number; message: string }
