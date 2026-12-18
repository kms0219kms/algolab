import {
  Link,
  createFileRoute,
  notFound,
  useNavigate,
} from "@tanstack/react-router"
import { useSetAtom } from "jotai"
import { FlaskConicalIcon } from "lucide-react"
import { ALGORITHMS, isAlgorithmId } from "@/algorithms/registry"
import { PageHeader } from "@/components/layout/page-header"
import { PseudocodeView } from "@/components/visualization/pseudocode-view"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { vizLeftAtom } from "@/features/laboratory/atoms"

export const Route = createFileRoute("/algorithms/$algorithmId")({
  remountDeps: ({ params }) => params.algorithmId,
  loader: ({ params }) => {
    if (!isAlgorithmId(params.algorithmId)) throw notFound()
    return { id: params.algorithmId }
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: `${loaderData ? ALGORITHMS[loaderData.id].info.name : "알고리즘"} · AlgoLab`,
      },
    ],
  }),
  component: AlgorithmDetail,
})

function AlgorithmDetail() {
  const { id } = Route.useLoaderData()
  const info = ALGORITHMS[id].info
  const setLeft = useSetAtom(vizLeftAtom)
  const navigate = useNavigate()

  return (
    <article className="mx-auto flex max-w-5xl flex-col gap-8 px-3 py-6 sm:px-6">
      <nav aria-label="이동 경로" className="text-sm text-muted-foreground">
        <Link
          to="/algorithms"
          className="hover:text-foreground hover:underline"
        >
          알고리즘
        </Link>{" "}
        / {info.name}
      </nav>
      <PageHeader
        title={`${info.name} · ${info.koreanName}`}
        description={info.summary}
        actions={
          <Button
            onClick={() => {
              setLeft(id)
              void navigate({ to: "/lab" })
            }}
          >
            <FlaskConicalIcon />
            실험실에서 비교하기
          </Button>
        }
      />
      <section
        aria-labelledby="props"
        className="grid gap-6 md:grid-cols-[1fr_18rem]"
      >
        <div className="flex flex-col gap-3 text-sm leading-relaxed">
          <h2 id="props" className="sr-only">
            설명
          </h2>
          {info.description.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
        <dl className="grid h-fit grid-cols-2 gap-x-4 gap-y-2 rounded-md border p-3 text-sm">
          <dt className="text-muted-foreground">최선</dt>
          <dd className="font-mono">{info.complexity.best}</dd>
          <dt className="text-muted-foreground">평균</dt>
          <dd className="font-mono">{info.complexity.average}</dd>
          <dt className="text-muted-foreground">최악</dt>
          <dd className="font-mono">{info.complexity.worst}</dd>
          <dt className="text-muted-foreground">보조 공간</dt>
          <dd className="font-mono">{info.complexity.space}</dd>
          <dt className="text-muted-foreground">안정 정렬</dt>
          <dd>
            {info.stable ? (
              <Badge variant="secondary">예</Badge>
            ) : (
              <Badge variant="outline">아니오</Badge>
            )}
          </dd>
          <dt className="text-muted-foreground">제자리 정렬</dt>
          <dd>
            {info.inPlace ? (
              <Badge variant="secondary">예</Badge>
            ) : (
              <Badge variant="outline">아니오</Badge>
            )}
          </dd>
        </dl>
      </section>
      <section aria-labelledby="pseudo" className="flex flex-col gap-2">
        <h2 id="pseudo" className="font-semibold">
          의사코드
        </h2>
        <PseudocodeView
          lines={info.pseudocode}
          activeLine={null}
          label={`${info.name} 의사코드`}
        />
      </section>
      <div className="grid gap-6 md:grid-cols-2">
        <section aria-labelledby="uses">
          <h2 id="uses" className="font-semibold">
            적합한 경우
          </h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {info.useCases.map((u) => (
              <li key={u}>{u}</li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="limits">
          <h2 id="limits" className="font-semibold">
            한계
          </h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {info.limitations.map((u) => (
              <li key={u}>{u}</li>
            ))}
          </ul>
        </section>
      </div>
      <section
        aria-labelledby="impl"
        className="rounded-md border bg-muted/30 p-4"
      >
        <h2 id="impl" className="font-semibold">
          AlgoLab 구현 세부사항
        </h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          {info.implementationNotes.map((u) => (
            <li key={u}>{u}</li>
          ))}
          <li>
            연산 집계 규칙: 원소 간 비교 1회 = 비교 1, 교환 1회 = 교환 1 + 쓰기
            2, 원본 배열에 값 대입 1회 = 쓰기 1.
          </li>
        </ul>
      </section>
    </article>
  )
}
