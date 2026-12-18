import { ALGORITHMS } from "@/algorithms/registry"
import {
  ALGORITHM_COLOR_VAR,
  ALGORITHM_MARKER,
} from "@/components/common/algorithm-style"
import { MarkerIcon } from "@/components/common/marker"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { comparisonsRatio, type ResultPoint } from "./result-model"

const ms = new Intl.NumberFormat("ko-KR", { maximumSignificantDigits: 4 })
const int = new Intl.NumberFormat("ko-KR")
const fmtMs = (v: number) => (Number.isFinite(v) ? ms.format(v) : "–")
const fmtInt = (v: number | null) => (v === null ? "–" : int.format(v))

export function ResultsTable({
  points,
  caption,
  testId,
}: {
  points: readonly ResultPoint[]
  caption: string
  testId?: string
}) {
  const sorted = [...points].sort(
    (a, b) => a.size - b.size || a.algorithm.localeCompare(b.algorithm)
  )
  return (
    <div className="overflow-x-auto rounded-md border" data-testid={testId}>
      <Table className="text-xs">
        <TableCaption className="mt-2 mb-2 px-2 text-left">
          {caption}
        </TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>알고리즘</TableHead>
            <TableHead className="text-right">n</TableHead>
            <TableHead>이론(평균)</TableHead>
            <TableHead className="text-right">중앙값 ms</TableHead>
            <TableHead className="text-right">평균 ms</TableHead>
            <TableHead className="text-right">표준편차</TableHead>
            <TableHead className="text-right">p25–p75</TableHead>
            <TableHead className="text-right">CV</TableHead>
            <TableHead className="text-right">표본×배치</TableHead>
            <TableHead className="text-right">비교</TableHead>
            <TableHead className="text-right">교환</TableHead>
            <TableHead className="text-right">쓰기</TableHead>
            <TableHead
              className="text-right"
              title="비교 횟수 ÷ (n²/2 또는 n·log₂n)"
            >
              비교/f(n)
            </TableHead>
            <TableHead>상태</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.map((p) => {
            const info = ALGORITHMS[p.algorithm].info
            const ratio = comparisonsRatio(p)
            return (
              <TableRow key={`${p.source}-${p.algorithm}-${p.size}`}>
                <TableCell className="whitespace-nowrap">
                  <span className="flex items-center gap-1.5">
                    <MarkerIcon
                      shape={ALGORITHM_MARKER[p.algorithm]}
                      color={ALGORITHM_COLOR_VAR[p.algorithm]}
                      hollow={p.source === "imported"}
                    />
                    {info.name}
                  </span>
                </TableCell>
                <TableCell className="text-right font-mono tabular-nums">
                  {int.format(p.size)}
                </TableCell>
                <TableCell className="font-mono">
                  {info.complexity.average}
                </TableCell>
                <TableCell className="text-right font-mono tabular-nums">
                  {fmtMs(p.median)}
                </TableCell>
                <TableCell className="text-right font-mono tabular-nums">
                  {fmtMs(p.mean)}
                </TableCell>
                <TableCell className="text-right font-mono tabular-nums">
                  {fmtMs(p.stdDev)}
                </TableCell>
                <TableCell className="text-right font-mono whitespace-nowrap tabular-nums">
                  {fmtMs(p.p25)}–{fmtMs(p.p75)}
                </TableCell>
                <TableCell className="text-right font-mono tabular-nums">
                  {p.mean > 0
                    ? `${(100 * (p.stdDev / p.mean)).toFixed(1)}%`
                    : "–"}
                </TableCell>
                <TableCell className="text-right font-mono tabular-nums">
                  {p.count}×{p.batchSize}
                </TableCell>
                <TableCell className="text-right font-mono tabular-nums">
                  {fmtInt(p.comparisons)}
                </TableCell>
                <TableCell className="text-right font-mono tabular-nums">
                  {fmtInt(p.swaps)}
                </TableCell>
                <TableCell className="text-right font-mono tabular-nums">
                  {fmtInt(p.writes)}
                </TableCell>
                <TableCell className="text-right font-mono tabular-nums">
                  {ratio === null ? "–" : ratio.toFixed(3)}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  <span className="flex gap-1">
                    {p.lowConfidence ? (
                      <Badge
                        variant="outline"
                        title="측정 시간이 타이머 해상도에 가까워 신뢰도가 낮습니다"
                      >
                        ⚠ 저신뢰
                      </Badge>
                    ) : null}
                    {p.verified ? null : (
                      <Badge variant="destructive">검증 실패</Badge>
                    )}
                    {p.source === "imported" ? (
                      <Badge variant="secondary">가져옴</Badge>
                    ) : null}
                  </span>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
