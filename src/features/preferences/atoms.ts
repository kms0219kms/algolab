import { atomWithStorage, createJSONStorage } from "jotai/utils"

export type ThemePreference = "light" | "dark" | "system"
const THEMES: readonly ThemePreference[] = ["light", "dark", "system"]

function isTheme(value: unknown): value is ThemePreference {
  return THEMES.some((t) => t === value)
}

const storage = createJSONStorage<ThemePreference>(() => localStorage)

/** Small persistent preference → localStorage via atomWithStorage. Invalid stored values fall back to "system". */
export const themePreferenceAtom = atomWithStorage<ThemePreference>(
  "algolab:theme",
  "system",
  {
    ...storage,
    getItem: (key, initial) => {
      const value: unknown = storage.getItem(key, initial)
      return isTheme(value) ? value : initial
    },
  },
  { getOnInit: true }
)
