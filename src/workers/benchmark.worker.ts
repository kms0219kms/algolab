/// <reference lib="webworker" />
import { runBenchmark } from "@/lib/benchmark/engine"
import { assessWorkload } from "@/lib/benchmark/limits"
import type { WorkerRequest, WorkerResponse } from "@/lib/benchmark/protocol"

declare const self: DedicatedWorkerGlobalScope

const post = (message: WorkerResponse) => self.postMessage(message)

self.addEventListener("message", (event: MessageEvent<WorkerRequest>) => {
  const message = event.data
  if (message.type !== "run") return
  const { runId, config } = message
  try {
    // Defense in depth: re-check limits inside the worker.
    const assessment = assessWorkload(config)
    if (assessment.level === "blocked")
      throw new Error(assessment.errors.join(" "))
    const result = runBenchmark(config, {
      now: () => performance.now(),
      onProgress: (progress) => post({ type: "progress", runId, progress }),
      environment: {
        userAgent: self.navigator.userAgent,
        hardwareConcurrency: self.navigator.hardwareConcurrency ?? null,
        crossOriginIsolated: self.crossOriginIsolated,
      },
    })
    post({ type: "result", runId, result })
  } catch (error) {
    post({
      type: "error",
      runId,
      message: error instanceof Error ? error.message : String(error),
    })
  }
})
