import { useAtomValue } from "jotai"
import { useEffect } from "react"
import { themePreferenceAtom } from "@/features/preferences/atoms"

const QUERY = "(prefers-color-scheme: dark)"

/** Applies the theme preference (light / dark / system) to <html>. */
export function ThemeSync() {
  const preference = useAtomValue(themePreferenceAtom)
  useEffect(() => {
    const media = window.matchMedia(QUERY)
    const apply = () => {
      const resolved =
        preference === "system"
          ? media.matches
            ? "dark"
            : "light"
          : preference
      const root = document.documentElement
      root.classList.toggle("dark", resolved === "dark")
      root.classList.toggle("light", resolved === "light")
      root.style.colorScheme = resolved
      root.dataset.theme = resolved
    }
    apply()
    if (preference !== "system") return
    media.addEventListener("change", apply)
    return () => media.removeEventListener("change", apply)
  }, [preference])
  return null
}
