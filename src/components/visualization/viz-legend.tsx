export const VIZ_GLYPH = {
  compare: "◆",
  swap: "⇄",
  write: "↓",
  focus: "●",
} as const

const ITEMS = [
  { key: "bar", label: "기본", color: "var(--viz-bar)", glyph: "" },
  {
    key: "compare",
    label: "비교",
    color: "var(--viz-compare)",
    glyph: VIZ_GLYPH.compare,
  },
  {
    key: "swap",
    label: "교환",
    color: "var(--viz-swap)",
    glyph: VIZ_GLYPH.swap,
  },
  {
    key: "write",
    label: "쓰기",
    color: "var(--viz-write)",
    glyph: VIZ_GLYPH.write,
  },
  {
    key: "focus",
    label: "강조(피벗·key 등)",
    color: "var(--viz-focus)",
    glyph: VIZ_GLYPH.focus,
  },
  {
    key: "sorted",
    label: "확정(밑줄)",
    color: "var(--viz-sorted)",
    glyph: "▁",
  },
] as const

export function VizLegend() {
  return (
    <ul
      aria-label="시각화 범례"
      className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"
    >
      {ITEMS.map((item) => (
        <li key={item.key} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="inline-block size-3 rounded-[2px]"
            style={{ background: item.color }}
          />
          {item.glyph ? (
            <span aria-hidden className="font-mono text-foreground">
              {item.glyph}
            </span>
          ) : null}
          <span>{item.label}</span>
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span
          aria-hidden
          className="inline-block h-3 w-5 rounded-[2px] border border-dashed border-foreground/40 bg-foreground/5"
        />
        <span>활성 구간</span>
      </li>
    </ul>
  )
}
