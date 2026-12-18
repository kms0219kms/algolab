import { ALGORITHMS } from "@/algorithms/registry"
import { Badge } from "@/components/ui/badge"
import { useThrottledVersion } from "@/hooks/use-throttled-subscription"
import {
  describeEvent,
  type PlaybackController,
} from "@/lib/visualization/playback"
import { BarsCanvas } from "./bars-canvas"
import { PseudocodeView } from "./pseudocode-view"

const nf = new Intl.NumberFormat("ko-KR")

export function SortPane({
  controller,
  index,
  side,
}: {
  controller: PlaybackController
  index: number
  side: "왼쪽" | "오른쪽"
}) {
  useThrottledVersion(subscribeFor(controller))
  const runner = controller.runners[index]
  if (!runner) return null
  const info = ALGORITHMS[runner.algorithm].info
  const running = controller.status === "running"
  const operation = describeEvent(runner.lastEvent, runner.values)

  return (
    <section
      aria-label={`${side} 패널: ${info.name}`}
      className="flex min-w-0 flex-col gap-3 rounded-lg border p-3"
      data-testid={`sort-pane-${index}`}
    >
      <header className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold">{info.name}</h3>
        <span className="text-sm text-muted-foreground">{info.koreanName}</span>
        <div className="ml-auto flex items-center gap-1.5">
          <Badge variant="outline" className="font-mono">
            평균 {info.complexity.average}
          </Badge>
          {runner.done ? <Badge variant="secondary">완료 ✓</Badge> : null}
        </div>
      </header>
      <BarsCanvas
        controller={controller}
        index={index}
        label={`${info.name} 막대 시각화, 원소 ${runner.values.length}개`}
      />
      <dl className="grid grid-cols-4 gap-2 text-center">
        {[
          ["비교", runner.counts.comparisons],
          ["교환", runner.counts.swaps],
          ["쓰기", runner.counts.writes],
          ["이벤트", runner.steps],
        ].map(([label, value]) => (
          <div key={label} className="rounded-md bg-muted/50 px-1 py-1.5">
            <dt className="text-[11px] text-muted-foreground">{label}</dt>
            <dd
              className="font-mono text-sm tabular-nums"
              data-testid={`counter-${index}-${label}`}
            >
              {nf.format(Number(value))}
            </dd>
          </div>
        ))}
      </dl>
      <p
        className="min-h-5 truncate font-mono text-xs"
        aria-live={running ? "off" : "polite"}
        data-testid={`operation-${index}`}
      >
        <span className="text-muted-foreground">현재 연산 · </span>
        {operation}
        {runner.highlight && !runner.done ? (
          <span className="text-muted-foreground">
            {" "}
            · {runner.highlight.label}
          </span>
        ) : null}
      </p>
      <PseudocodeView
        lines={info.pseudocode}
        activeLine={runner.lastEvent?.line ?? null}
        label={`${info.name} 의사코드`}
      />
    </section>
  )
}

const subscribeCache = new WeakMap<
  PlaybackController,
  (l: () => void) => () => void
>()
function subscribeFor(controller: PlaybackController) {
  let fn = subscribeCache.get(controller)
  if (!fn) {
    fn = (listener) => {
      const a = controller.subscribe(listener)
      const b = controller.onStatus(listener)
      return () => {
        a()
        b()
      }
    }
    subscribeCache.set(controller, fn)
  }
  return fn
}
