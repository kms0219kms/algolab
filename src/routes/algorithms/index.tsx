import { Link, createFileRoute } from "@tanstack/react-router"
import { ALGORITHM_LIST } from "@/algorithms/registry"
import {
  ALGORITHM_COLOR_VAR,
  ALGORITHM_MARKER,
} from "@/components/common/algorithm-style"
import { MarkerIcon } from "@/components/common/marker"
import { PageHeader } from "@/components/layout/page-header"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

export const Route = createFileRoute("/algorithms/")({
  head: () => ({ meta: [{ title: "알고리즘 · AlgoLab" }] }),
  component: AlgorithmsIndex,
})

function AlgorithmsIndex() {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-3 py-6 sm:px-6">
      <PageHeader
        title="알고리즘"
        description="구현된 정렬 알고리즘의 이론적 성질 비교. 이름을 눌러 자세한 설명과 의사코드를 확인하세요."
      />
      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>알고리즘</TableHead>
              <TableHead>최선</TableHead>
              <TableHead>평균</TableHead>
              <TableHead>최악</TableHead>
              <TableHead>보조 공간</TableHead>
              <TableHead>안정</TableHead>
              <TableHead>제자리</TableHead>
              <TableHead className="min-w-64">요약</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {ALGORITHM_LIST.map(({ info }) => (
              <TableRow key={info.id}>
                <TableCell className="whitespace-nowrap">
                  <Link
                    to="/algorithms/$algorithmId"
                    params={{ algorithmId: info.id }}
                    className="flex items-center gap-2 font-medium underline-offset-4 hover:underline"
                  >
                    <MarkerIcon
                      shape={ALGORITHM_MARKER[info.id]}
                      color={ALGORITHM_COLOR_VAR[info.id]}
                    />
                    {info.name}
                    <span className="font-normal text-muted-foreground">
                      {info.koreanName}
                    </span>
                  </Link>
                </TableCell>
                <TableCell className="font-mono">
                  {info.complexity.best}
                </TableCell>
                <TableCell className="font-mono">
                  {info.complexity.average}
                </TableCell>
                <TableCell className="font-mono">
                  {info.complexity.worst}
                </TableCell>
                <TableCell className="font-mono">
                  {info.complexity.space}
                </TableCell>
                <TableCell>{info.stable ? "예" : "아니오"}</TableCell>
                <TableCell>{info.inPlace ? "예" : "아니오"}</TableCell>
                <TableCell className="text-sm whitespace-normal text-muted-foreground">
                  {info.summary}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="text-xs text-muted-foreground">
        복잡도는 이론적 분석 결과입니다. 실제 실행 시간은 상수 계수, 캐시, JIT
        최적화, 입력 분포에 따라 달라지며 실험실의 벤치마크 탭에서 직접 측정할
        수 있습니다.
      </p>
    </div>
  )
}
