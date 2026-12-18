import type { AlgorithmId } from "@/algorithms/types"

/** Consistent per-algorithm visual identity. Color is always paired with a marker shape and the name. */
export const ALGORITHM_COLOR_VAR: Record<AlgorithmId, string> = {
  bubble: "var(--algo-bubble)",
  selection: "var(--algo-selection)",
  insertion: "var(--algo-insertion)",
  merge: "var(--algo-merge)",
  quick: "var(--algo-quick)",
  heap: "var(--algo-heap)",
}

export type MarkerShape =
  "circle" | "square" | "triangle" | "diamond" | "cross" | "triangleDown"

export const ALGORITHM_MARKER: Record<AlgorithmId, MarkerShape> = {
  bubble: "circle",
  selection: "square",
  insertion: "triangle",
  merge: "diamond",
  quick: "cross",
  heap: "triangleDown",
}
