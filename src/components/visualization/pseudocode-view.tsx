import { cn } from "cn"

export function PseudocodeView({
  lines,
  activeLine,
  label,
}: {
  lines: readonly string[]
  activeLine: number | null
  label: string
}) {
  return (
    <ol
      aria-label={label}
      className="overflow-x-auto rounded-md border bg-muted/40 py-1.5 font-pseudocode text-[11px] leading-5"
    >
      {lines.map((line, index) => {
        const active = index === activeLine
        return (
          <li
            key={index}
            aria-current={active ? "step" : undefined}
            className={cn(
              "flex gap-2 pr-3 whitespace-pre",
              active && "bg-viz-compare/25 font-semibold text-foreground"
            )}
          >
            <span
              aria-hidden
              className="w-4 shrink-0 text-center text-muted-foreground"
            >
              {active ? "▶" : ""}
            </span>
            <span className="w-5 shrink-0 text-right text-muted-foreground tabular-nums select-none">
              {index + 1}
            </span>
            <span>{line}</span>
          </li>
        )
      })}
    </ol>
  )
}
