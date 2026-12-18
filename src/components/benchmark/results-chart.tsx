import { useMemo } from "react"
import {
  CartesianGrid,
  ErrorBar,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { ALGORITHMS } from "@/algorithms/registry"
import type { AlgorithmId } from "@/algorithms/types"
import {
  ALGORITHM_COLOR_VAR,
  ALGORITHM_MARKER,
} from "@/components/common/algorithm-style"
import { MarkerPath } from "@/components/common/marker"
import {
  METRIC_LABEL,
  metricValue,
  type Metric,
  type ResultPoint,
  type ResultSource,
} from "./result-model"

export interface ChartOptions {
  metric: Metric
  xLog: boolean
  yLog: boolean
  algorithms: readonly AlgorithmId[]
  sources: readonly ResultSource[]
}

const SOURCE_SUFFIX: Record<ResultSource, string> = {
  local: "",
  imported: " (가져옴)",
}
const nf = new Intl.NumberFormat("ko-KR", { maximumSignificantDigits: 4 })

type Row = Record<string, number | [number, number] | null>

export function ResultsChart({
  points,
  options,
}: {
  points: readonly ResultPoint[]
  options: ChartOptions
}) {
  const { metric, xLog, yLog } = options

  const { rows, series } = useMemo(() => {
    const visible = points.filter(
      (p) =>
        options.algorithms.includes(p.algorithm) &&
        options.sources.includes(p.source)
    )
    const bySize = new Map<number, Row>()
    const keys = new Map<
      string,
      { algorithm: AlgorithmId; source: ResultSource }
    >()
    for (const p of visible) {
      const value = metricValue(p, metric)
      if (value === null || (yLog && value <= 0)) continue
      const key = `${p.source}:${p.algorithm}`
      keys.set(key, { algorithm: p.algorithm, source: p.source })
      const row = bySize.get(p.size) ?? { size: p.size }
      row[key] = value
      if (metric === "time")
        row[`${key}:iqr`] = [
          Math.max(0, p.median - p25Safe(p)),
          Math.max(0, p.p75 - p.median),
        ]
      bySize.set(p.size, row)
    }
    return {
      rows: [...bySize.values()].sort(
        (a, b) => Number(a.size) - Number(b.size)
      ),
      series: [...keys.entries()].map(([key, v]) => ({ key, ...v })),
    }
  }, [points, options.algorithms, options.sources, metric, yLog])

  if (series.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        표시할 데이터가 없습니다. 지표·알고리즘 선택을 확인하세요.
      </p>
    )
  }

  return (
    <figure
      aria-label={`${METRIC_LABEL[metric]} 대 입력 크기 차트`}
      className="w-full"
    >
      <div className="h-96 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={rows}
            margin={{ top: 8, right: 16, bottom: 8, left: 16 }}
          >
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
            <XAxis
              dataKey="size"
              type="number"
              scale={xLog ? "log" : "linear"}
              domain={["dataMin", "dataMax"]}
              allowDataOverflow
              tickFormatter={(v: number) => nf.format(v)}
              stroke="var(--muted-foreground)"
              fontSize={11}
              label={{
                value: `입력 크기 n${xLog ? " (로그 축)" : ""}`,
                position: "insideBottom",
                offset: -2,
                fontSize: 11,
                fill: "var(--muted-foreground)",
              }}
              height={40}
            />
            <YAxis
              type="number"
              scale={yLog ? "log" : "linear"}
              domain={yLog ? ["auto", "auto"] : [0, "auto"]}
              allowDataOverflow
              tickFormatter={(v: number) => nf.format(v)}
              stroke="var(--muted-foreground)"
              fontSize={11}
              width={64}
              label={{
                value: `${METRIC_LABEL[metric]}${yLog ? " (로그 축)" : ""}`,
                angle: -90,
                position: "insideLeft",
                offset: 4,
                fontSize: 11,
                fill: "var(--muted-foreground)",
                style: { textAnchor: "middle" },
              }}
            />
            <Tooltip
              contentStyle={{
                background: "var(--popover)",
                border: "1px solid var(--border)",
                borderRadius: 6,
                fontSize: 12,
              }}
              labelFormatter={(v) => `n = ${nf.format(Number(v))}`}
              formatter={(value, name) => [
                Array.isArray(value)
                  ? value.join("–")
                  : nf.format(Number(value)),
                String(name),
              ]}
            />
            <Legend
              verticalAlign="top"
              align="left"
              wrapperStyle={{ fontSize: 12, paddingBottom: 8 }}
            />
            {series.map((s) => {
              const color = ALGORITHM_COLOR_VAR[s.algorithm]
              const hollow = s.source === "imported"
              const shape = ALGORITHM_MARKER[s.algorithm]
              return (
                <Line
                  key={s.key}
                  dataKey={s.key}
                  name={`${ALGORITHMS[s.algorithm].info.name}${SOURCE_SUFFIX[s.source]}`}
                  stroke={color}
                  strokeWidth={hollow ? 1.5 : 2}
                  strokeDasharray={hollow ? "6 4" : undefined}
                  isAnimationActive={false}
                  connectNulls
                  dot={(props: { cx?: number; cy?: number; index?: number }) =>
                    props.cx === undefined || props.cy === undefined ? (
                      <g key={`${s.key}-${props.index}`} />
                    ) : (
                      <MarkerPath
                        key={`${s.key}-${props.index}`}
                        shape={shape}
                        cx={props.cx}
                        cy={props.cy}
                        color={color}
                        hollow={hollow}
                      />
                    )
                  }
                  legendType={hollow ? "plainline" : "line"}
                >
                  {metric === "time" ? (
                    <ErrorBar
                      dataKey={`${s.key}:iqr`}
                      width={4}
                      stroke={color}
                      strokeOpacity={0.7}
                      direction="y"
                    />
                  ) : null}
                </Line>
              )
            })}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="mt-1 text-xs text-muted-foreground">
        {metric === "time"
          ? "점: 중앙값 · 오차 막대: 사분위 범위(p25–p75). 측정값은 기기·브라우저·실행 시점에 따라 달라집니다."
          : "연산 횟수는 같은 입력에 대해 결정적(deterministic)이며 기기와 무관합니다."}{" "}
        실선/채운 표식 = 이번 측정, 점선/빈 표식 = 가져온 결과.
        {yLog ? " 로그 축에서는 0인 값이 표시되지 않습니다." : ""}
      </figcaption>
    </figure>
  )
}

function p25Safe(p: ResultPoint) {
  return Math.min(p.p25, p.median)
}
