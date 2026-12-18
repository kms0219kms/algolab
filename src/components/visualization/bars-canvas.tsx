import { useEffect, useRef } from "react"
import type {
  PlaybackController,
  RunnerState,
} from "@/lib/visualization/playback"
import { VIZ_GLYPH } from "./viz-legend"

interface Palette {
  bar: string
  compare: string
  swap: string
  write: string
  sorted: string
  focus: string
  foreground: string
  range: string
}

function readPalette(el: HTMLElement): Palette {
  const css = getComputedStyle(el)
  const v = (name: string, fallback: string) =>
    css.getPropertyValue(name).trim() || fallback
  return {
    bar: v("--viz-bar", "#999"),
    compare: v("--viz-compare", "#e69f00"),
    swap: v("--viz-swap", "#d55e00"),
    write: v("--viz-write", "#0072b2"),
    sorted: v("--viz-sorted", "#009e73"),
    focus: v("--viz-focus", "#cc79a7"),
    foreground: v("--foreground", "#111"),
    range: v("--muted", "#eee"),
  }
}

const TOP_GUTTER = 16
const BOTTOM_GUTTER = 5

export function drawBars(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: RunnerState,
  palette: Palette,
  maxValue: number,
  sweepIndex: number | null = null
) {
  const { values, sorted, lastEvent, highlight } = state
  const n = values.length
  ctx.clearRect(0, 0, width, height)
  if (n === 0) return
  const slot = width / n
  const gap = slot > 6 ? Math.max(1, slot * 0.15) : 0
  const barWidth = Math.max(1, slot - gap)
  const usable = height - TOP_GUTTER - BOTTOM_GUTTER

  if (highlight?.range) {
    const [from, to] = highlight.range
    ctx.fillStyle = palette.range
    ctx.fillRect(from * slot, 0, (to - from) * slot, height - BOTTOM_GUTTER)
  }

  const role = new Uint8Array(n) // 0 none, 1 compare, 2 swap, 3 write, 4 focus
  for (const i of highlight?.indices ?? []) if (i >= 0 && i < n) role[i] = 4
  if (lastEvent) {
    if (lastEvent.type === "compare") role[lastEvent.i] = role[lastEvent.j] = 1
    else if (lastEvent.type === "compareValue") role[lastEvent.i] = 1
    else if (lastEvent.type === "swap")
      role[lastEvent.i] = role[lastEvent.j] = 2
    else if (lastEvent.type === "write") role[lastEvent.i] = 3
  }
  if (sweepIndex !== null) role[sweepIndex] = 4
  const colors = [
    palette.bar,
    palette.compare,
    palette.swap,
    palette.write,
    palette.focus,
  ]
  const glyphs = [
    "",
    VIZ_GLYPH.compare,
    VIZ_GLYPH.swap,
    VIZ_GLYPH.write,
    VIZ_GLYPH.focus,
  ]

  ctx.textAlign = "center"
  ctx.textBaseline = "bottom"
  ctx.font = `${Math.min(12, Math.max(8, slot * 0.9))}px ui-monospace, monospace`
  for (let i = 0; i < n; i++) {
    const h = Math.max(2, (values[i] / maxValue) * usable)
    const x = i * slot + gap / 2
    const y = TOP_GUTTER + usable - h
    ctx.fillStyle = role[i]
      ? colors[role[i]]
      : sorted[i]
        ? palette.sorted
        : palette.bar
    ctx.fillRect(x, y, barWidth, h)
    if (sorted[i]) {
      ctx.fillStyle = palette.sorted
      ctx.fillRect(x, height - BOTTOM_GUTTER + 1, barWidth, BOTTOM_GUTTER - 1)
    }
    if (role[i]) {
      ctx.fillStyle = palette.foreground
      ctx.fillText(
        glyphs[role[i]],
        x + barWidth / 2,
        Math.max(TOP_GUTTER - 1, y - 1)
      )
    }
  }
}

/**
 * Canvas renderer for one runner. Subscribes to the controller directly and redraws on every emitted frame,
 * bypassing React rendering for high-frequency updates.
 */
export function BarsCanvas({
  controller,
  index,
  label,
}: {
  controller: PlaybackController
  index: number
  label: string
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    let palette = readPalette(canvas)
    let size = { w: 0, h: 0 }
    const runner = controller.runners[index]
    if (!runner) return
    let maxValue = 1
    for (const v of runner.values) maxValue = Math.max(maxValue, v)

    let sweepIndex: number | null = null
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
    const draw = () => {
      if (size.w === 0) return
      ctx.setTransform(
        window.devicePixelRatio,
        0,
        0,
        window.devicePixelRatio,
        0,
        0
      )
      drawBars(
        ctx,
        size.w,
        size.h,
        runner,
        palette,
        maxValue,
        motion.matches ? null : sweepIndex
      )
    }
    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = window.devicePixelRatio || 1
      size = { w: rect.width, h: rect.height }
      canvas.width = Math.round(rect.width * dpr)
      canvas.height = Math.round(rect.height * dpr)
      draw()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    // Re-read CSS variables when the theme class on <html> changes.
    const themeObserver = new MutationObserver(() => {
      palette = readPalette(canvas)
      draw()
    })
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    })
    const unsubscribe = controller.subscribe(draw)
    const stopSweep = controller.onCompletionSweep((runnerIndex, position) => {
      if (runnerIndex !== index) return
      sweepIndex = position
      if (!motion.matches || position === null) draw()
    })
    motion.addEventListener("change", draw)
    resize()
    return () => {
      observer.disconnect()
      themeObserver.disconnect()
      unsubscribe()
      stopSweep()
      motion.removeEventListener("change", draw)
    }
  }, [controller, index])

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={label}
      className="block h-48 w-full sm:h-56"
    />
  )
}
