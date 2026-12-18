import { useCallback, useEffect, useState } from "react"
import {
  historyRepository,
  type CorruptRecord,
  type HistoryRecord,
} from "@/lib/storage/history"

export type HistoryState =
  | { status: "loading" }
  | { status: "ready"; records: HistoryRecord[]; corrupt: CorruptRecord[] }
  | { status: "error"; message: string }

/** Loads local history from IndexedDB. History is local UI data, so it lives in component state, not atoms. */
export function useHistory() {
  const [state, setState] = useState<HistoryState>({ status: "loading" })
  const reload = useCallback(async () => {
    try {
      const { records, corrupt } = await historyRepository.list()
      setState({ status: "ready", records, corrupt })
    } catch (e) {
      setState({
        status: "error",
        message: e instanceof Error ? e.message : "기록을 불러오지 못했습니다.",
      })
    }
  }, [])
  useEffect(() => {
    let active = true
    historyRepository
      .list()
      .then(
        ({ records, corrupt }) =>
          active && setState({ status: "ready", records, corrupt })
      )
      .catch(
        (e: unknown) =>
          active &&
          setState({
            status: "error",
            message:
              e instanceof Error ? e.message : "기록을 불러오지 못했습니다.",
          })
      )
    return () => {
      active = false
    }
  }, [])
  return { state, reload }
}
