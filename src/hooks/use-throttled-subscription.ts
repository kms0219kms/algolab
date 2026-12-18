import { useEffect, useState } from "react"

/**
 * Re-renders the calling component at most `fps` times per second while `subscribe` keeps firing.
 * Used to mirror high-frequency controller state (counters, current operation) into text without
 * re-rendering on every animation frame.
 */
export function useThrottledVersion(
  subscribe: ((listener: () => void) => () => void) | null,
  fps = 12
): number {
  const [version, setVersion] = useState(0)
  useEffect(() => {
    if (!subscribe) return
    const interval = 1000 / fps
    let last = 0
    let timer: ReturnType<typeof setTimeout> | null = null
    const bump = () => {
      last = performance.now()
      timer = null
      setVersion((v) => v + 1)
    }
    const unsubscribe = subscribe(() => {
      const elapsed = performance.now() - last
      if (elapsed >= interval) bump()
      else timer ??= setTimeout(bump, interval - elapsed)
    })
    return () => {
      unsubscribe()
      if (timer) clearTimeout(timer)
    }
  }, [subscribe, fps])
  return version
}
