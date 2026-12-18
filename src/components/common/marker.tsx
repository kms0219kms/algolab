import type { MarkerShape } from "./algorithm-style"

interface MarkerProps {
  shape: MarkerShape
  cx: number
  cy: number
  r?: number
  color: string
  hollow?: boolean
}

/** SVG marker used in charts and legends so series are distinguishable without color. */
export function MarkerPath({
  shape,
  cx,
  cy,
  r = 4,
  color,
  hollow = false,
}: MarkerProps) {
  const fill = hollow ? "var(--background)" : color
  const common = { stroke: color, strokeWidth: 1.5, fill }
  switch (shape) {
    case "circle":
      return <circle cx={cx} cy={cy} r={r} {...common} />
    case "square":
      return (
        <rect x={cx - r} y={cy - r} width={2 * r} height={2 * r} {...common} />
      )
    case "triangle":
      return (
        <polygon
          points={`${cx},${cy - r * 1.2} ${cx + r * 1.1},${cy + r * 0.8} ${cx - r * 1.1},${cy + r * 0.8}`}
          {...common}
        />
      )
    case "triangleDown":
      return (
        <polygon
          points={`${cx},${cy + r * 1.2} ${cx + r * 1.1},${cy - r * 0.8} ${cx - r * 1.1},${cy - r * 0.8}`}
          {...common}
        />
      )
    case "diamond":
      return (
        <polygon
          points={`${cx},${cy - r * 1.3} ${cx + r * 1.3},${cy} ${cx},${cy + r * 1.3} ${cx - r * 1.3},${cy}`}
          {...common}
        />
      )
    case "cross":
      return (
        <path
          d={`M${cx - r},${cy - r}L${cx + r},${cy + r}M${cx - r},${cy + r}L${cx + r},${cy - r}`}
          stroke={color}
          strokeWidth={2.2}
          fill="none"
        />
      )
  }
}

export function MarkerIcon({
  shape,
  color,
  hollow,
  size = 12,
}: {
  shape: MarkerShape
  color: string
  hollow?: boolean
  size?: number
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      aria-hidden
      className="shrink-0"
    >
      <MarkerPath
        shape={shape}
        cx={6}
        cy={6}
        r={3.6}
        color={color}
        hollow={hollow}
      />
    </svg>
  )
}
