import { useMemo, useState } from "react"
import { ALGORITHMS } from "@/algorithms/registry"
import type { AlgorithmId } from "@/algorithms/types"
import {
  ALGORITHM_COLOR_VAR,
  ALGORITHM_MARKER,
} from "@/components/common/algorithm-style"
import { MarkerIcon } from "@/components/common/marker"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  METRIC_LABEL,
  type Metric,
  type ResultPoint,
  type ResultSource,
} from "./result-model"
import { ResultsChart } from "./results-chart"
import { ResultsTable } from "./results-table"

const METRICS: Metric[] = ["time", "comparisons", "writes", "swaps"]
const SHORT: Record<Metric, string> = {
  time: "시간",
  comparisons: "비교",
  writes: "쓰기",
  swaps: "교환",
}

export function ResultsView({
  local,
  imported,
}: {
  local: readonly ResultPoint[]
  imported: readonly ResultPoint[]
}) {
  const all = useMemo(() => [...local, ...imported], [local, imported])
  const algorithms = useMemo(
    () => [...new Set(all.map((p) => p.algorithm))],
    [all]
  )
  const [metric, setMetric] = useState<Metric>("time")
  const [xLog, setXLog] = useState(false)
  const [yLog, setYLog] = useState(false)
  const [hidden, setHidden] = useState<AlgorithmId[]>([])
  const [hiddenSources, setHiddenSources] = useState<ResultSource[]>([])
  const visible = algorithms.filter((a) => !hidden.includes(a))
  const sources = (["local", "imported"] as const).filter(
    (s) => !hiddenSources.includes(s)
  )

  return (
    <section aria-label="벤치마크 결과" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Tabs
          value={metric}
          onValueChange={(v) =>
            setMetric(METRICS.find((m) => m === v) ?? "time")
          }
        >
          <TabsList aria-label="지표 선택">
            {METRICS.map((m) => (
              <TabsTrigger key={m} value={m}>
                {SHORT[m]}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="flex items-center gap-2">
          <Switch id="x-log" checked={xLog} onCheckedChange={setXLog} />
          <Label htmlFor="x-log">X 로그</Label>
        </div>
        <div className="flex items-center gap-2">
          <Switch id="y-log" checked={yLog} onCheckedChange={setYLog} />
          <Label htmlFor="y-log">Y 로그</Label>
        </div>
        {imported.length > 0 && local.length > 0 ? (
          <fieldset className="flex items-center gap-3">
            <legend className="sr-only">결과 출처</legend>
            {(["local", "imported"] as const).map((s) => (
              <label key={s} className="flex items-center gap-1.5 text-sm">
                <Checkbox
                  checked={!hiddenSources.includes(s)}
                  onCheckedChange={(c) =>
                    setHiddenSources((prev) =>
                      c ? prev.filter((x) => x !== s) : [...prev, s]
                    )
                  }
                />
                {s === "local" ? "이번 측정" : "가져온 결과"}
              </label>
            ))}
          </fieldset>
        ) : null}
      </div>
      <fieldset className="flex flex-wrap gap-x-4 gap-y-2">
        <legend className="sr-only">표시할 알고리즘</legend>
        {algorithms.map((a) => (
          <label key={a} className="flex items-center gap-1.5 text-sm">
            <Checkbox
              checked={!hidden.includes(a)}
              onCheckedChange={(c) =>
                setHidden((prev) =>
                  c ? prev.filter((x) => x !== a) : [...prev, a]
                )
              }
            />
            <MarkerIcon
              shape={ALGORITHM_MARKER[a]}
              color={ALGORITHM_COLOR_VAR[a]}
            />
            {ALGORITHMS[a].info.name}
          </label>
        ))}
      </fieldset>
      <h3 className="text-sm font-medium">
        {METRIC_LABEL[metric]} — 입력 크기별
      </h3>
      <ResultsChart
        points={all}
        options={{ metric, xLog, yLog, algorithms: visible, sources }}
      />
      {local.length > 0 ? (
        <ResultsTable
          points={local}
          caption="이번 측정 결과 (이 기기에서 방금 측정)"
          testId="local-results-table"
        />
      ) : null}
      {imported.length > 0 ? (
        <ResultsTable
          points={imported}
          caption="가져온 결과 (다른 기기·시점에서 측정되었을 수 있음 — 새 측정과 직접 비교할 때 주의)"
          testId="imported-results-table"
        />
      ) : null}
    </section>
  )
}
