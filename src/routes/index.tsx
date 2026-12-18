import { Link, createFileRoute } from "@tanstack/react-router"
import { ArrowRightIcon } from "lucide-react"
import { Button } from "@/components/ui/button"

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "AlgoLab · 정렬 알고리즘 실험실" }] }),
  component: Landing,
})

const POINTS = [
  {
    title: "보면서 이해하기",
    body: "두 알고리즘을 같은 입력에서 나란히 재생합니다. 비교·교환·쓰기 연산과 의사코드의 현재 줄을 단계별로 확인할 수 있습니다.",
  },
  {
    title: "측정으로 확인하기",
    body: "Web Worker에서 performance.now()로 실제 실행 시간을 측정하고, 중앙값·사분위수·표준편차와 결정적인 연산 횟수를 함께 보여줍니다.",
  },
  {
    title: "그대로 재현하기",
    body: "시드 기반 의사난수 생성기로 같은 입력을 다시 만듭니다. 실험 설정과 결과 요약은 서버 없이 URL 하나로 공유됩니다.",
  },
]

function Landing() {
  return (
    <div className="mx-auto max-w-5xl px-3 py-14 sm:px-6 sm:py-20">
      <p className="font-mono text-xs text-muted-foreground">
        Programmed World · CS project
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
        정렬 알고리즘을{" "}
        <span className="underline decoration-viz-compare decoration-4 underline-offset-4">
          관찰하고, 측정하고, 재현하는
        </span>{" "}
        실험실
      </h1>
      <p className="mt-4 max-w-2xl text-muted-foreground">
        AlgoLab은 정렬 알고리즘의 동작을 시각화하고, 이론적 시간 복잡도와 실제
        측정값의 관계를 직접 실험해 볼 수 있는 브라우저 기반 도구입니다. 모든
        계산은 여러분의 브라우저 안에서만 실행됩니다.
      </p>
      <div className="mt-8 flex flex-wrap gap-2">
        <Button size="lg" render={<Link to="/lab" />} data-testid="cta-lab">
          실험실 열기
          <ArrowRightIcon />
        </Button>
        <Button size="lg" variant="outline" render={<Link to="/algorithms" />}>
          알고리즘 살펴보기
        </Button>
      </div>
      <ol className="mt-16 grid gap-8 border-t pt-8 sm:grid-cols-3">
        {POINTS.map((p, i) => (
          <li key={p.title}>
            <span className="font-mono text-xs text-muted-foreground">
              0{i + 1}
            </span>
            <h2 className="mt-1 font-medium">{p.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{p.body}</p>
          </li>
        ))}
      </ol>
      <p className="mt-12 text-sm text-muted-foreground">
        지원 알고리즘: Bubble · Selection · Insertion · Merge · Quick · Heap
        Sort ·{" "}
        <Link
          to="/about"
          className="underline underline-offset-4 hover:text-foreground"
        >
          방법론과 설계 보기
        </Link>
      </p>
    </div>
  )
}
