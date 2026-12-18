import { useSetAtom } from "jotai"
import { useCallback } from "react"
import {
  BenchmarkCancelledError,
  BenchmarkClient,
} from "@/lib/benchmark/client"
import {
  beginBenchmarkAtom,
  benchmarkProgressAtom,
  cancelBenchmarkAtom,
  completeBenchmarkAtom,
  failBenchmarkAtom,
} from "./atoms"

/**
 * Single app-wide client so a running benchmark survives route changes.
 * The worker is created lazily on first run and recreated after cancellation.
 */
let client: BenchmarkClient | null = null
const getClient = () => (client ??= new BenchmarkClient())

export function useBenchmarkRunner() {
  const begin = useSetAtom(beginBenchmarkAtom)
  const progress = useSetAtom(benchmarkProgressAtom)
  const complete = useSetAtom(completeBenchmarkAtom)
  const fail = useSetAtom(failBenchmarkAtom)
  const markCancelled = useSetAtom(cancelBenchmarkAtom)

  const start = useCallback(() => {
    const snapshot = begin()
    if (!snapshot) return false
    getClient()
      .run(snapshot, progress)
      .then(complete)
      .catch((error: unknown) => {
        if (error instanceof BenchmarkCancelledError) return
        fail(error instanceof Error ? error.message : String(error))
      })
    return true
  }, [begin, progress, complete, fail])

  const cancel = useCallback(() => {
    client?.cancel()
    markCancelled()
  }, [markCancelled])

  return { start, cancel }
}
