import type { WorkerRequest, WorkerResponse } from "./protocol"
import type {
  BenchmarkConfig,
  BenchmarkProgress,
  BenchmarkResult,
} from "./types"

export class BenchmarkCancelledError extends Error {
  constructor() {
    super("Benchmark cancelled")
    this.name = "BenchmarkCancelledError"
  }
}

type WorkerFactory = () => Worker

const defaultFactory: WorkerFactory = () =>
  new Worker(new URL("../../workers/benchmark.worker.ts", import.meta.url), {
    type: "module",
    name: "benchmark",
  })

/**
 * Owns the benchmark worker. Cancellation terminates the worker (stopping even a long synchronous sort
 * immediately) and a fresh worker is created for the next run.
 */
export class BenchmarkClient {
  private worker: Worker | null = null
  private runId = 0
  private pending: { reject: (e: Error) => void } | null = null
  private readonly factory: WorkerFactory

  constructor(factory: WorkerFactory = defaultFactory) {
    this.factory = factory
  }

  get running(): boolean {
    return this.pending !== null
  }

  run(
    config: BenchmarkConfig,
    onProgress: (p: BenchmarkProgress) => void
  ): Promise<BenchmarkResult> {
    if (this.pending) this.cancel()
    const worker = (this.worker ??= this.factory())
    const runId = ++this.runId
    return new Promise<BenchmarkResult>((resolve, reject) => {
      this.pending = { reject }
      const cleanup = () => {
        worker.removeEventListener("message", onMessage)
        worker.removeEventListener("error", onError)
        if (this.runId === runId) this.pending = null
      }
      const onMessage = (event: MessageEvent<WorkerResponse>) => {
        const msg = event.data
        if (msg.runId !== runId) return
        if (msg.type === "progress") onProgress(msg.progress)
        else if (msg.type === "result") {
          cleanup()
          resolve(msg.result)
        } else {
          cleanup()
          reject(new Error(msg.message))
        }
      }
      const onError = (event: ErrorEvent) => {
        cleanup()
        this.disposeWorker()
        reject(new Error(event.message || "Worker error"))
      }
      worker.addEventListener("message", onMessage)
      worker.addEventListener("error", onError)
      const request: WorkerRequest = { type: "run", runId, config }
      worker.postMessage(request)
    })
  }

  cancel(): void {
    const pending = this.pending
    this.pending = null
    this.runId++
    this.disposeWorker()
    pending?.reject(new BenchmarkCancelledError())
  }

  dispose(): void {
    this.cancel()
  }

  private disposeWorker() {
    this.worker?.terminate()
    this.worker = null
  }
}
