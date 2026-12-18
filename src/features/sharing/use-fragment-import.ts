import { useLocation } from "@tanstack/react-router"
import { useSetAtom } from "jotai"
import { useEffect, useRef, useState } from "react"
import { applyExperimentAtom } from "@/features/laboratory/atoms"
import {
  ExperimentDecodeError,
  decodeExperiment,
  readFragmentParam,
} from "@/lib/serialization/fragment"

export interface FragmentImportError {
  message: string
  details: string[]
}

/**
 * Watches the URL fragment (#e=...) and restores a shared experiment after full validation.
 * Restores configuration only — it never starts a benchmark.
 */
export function useFragmentImport() {
  const hash = useLocation({ select: (l) => l.hash })
  const apply = useSetAtom(applyExperimentAtom)
  const lastProcessed = useRef<string | null>(null)
  const [error, setError] = useState<FragmentImportError | null>(null)
  const [pending, setPending] = useState(false)

  useEffect(() => {
    const value = readFragmentParam(hash)
    if (value === null || value === lastProcessed.current) return
    lastProcessed.current = value
    let cancelled = false
    setPending(true)
    decodeExperiment(value)
      .then((experiment) => {
        if (cancelled) return
        setError(null)
        if (!apply(experiment, "url")) {
          setError({
            message:
              "벤치마크가 실행 중이라 공유된 실험을 적용하지 않았습니다. 측정을 취소한 뒤 링크를 다시 여세요.",
            details: [],
          })
        }
      })
      .catch((e: unknown) => {
        if (cancelled) return
        if (e instanceof ExperimentDecodeError)
          setError({ message: e.message, details: e.details })
        else
          setError({
            message: "공유 링크를 처리하는 중 알 수 없는 오류가 발생했습니다.",
            details: [],
          })
      })
      .finally(() => !cancelled && setPending(false))
    return () => {
      cancelled = true
    }
  }, [hash, apply])

  return { error, pending, dismissError: () => setError(null) }
}
