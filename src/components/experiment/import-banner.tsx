import { useAtomValue, useSetAtom } from "jotai"
import { XIcon } from "lucide-react"
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  dismissImportedAtom,
  importedExperimentAtom,
} from "@/features/laboratory/atoms"
import type { FragmentImportError } from "@/features/sharing/use-fragment-import"
import { ALGORITHM_IMPLEMENTATION_VERSION } from "@/algorithms/registry"
import { describeExperiment } from "@/lib/serialization/export"

const SOURCE_LABEL = {
  url: "공유 링크",
  history: "로컬 기록",
  file: "JSON 파일",
} as const

export function ImportBanner({
  error,
  onDismissError,
}: {
  error: FragmentImportError | null
  onDismissError: () => void
}) {
  const imported = useAtomValue(importedExperimentAtom)
  const dismiss = useSetAtom(dismissImportedAtom)

  return (
    <>
      {error ? (
        <Alert variant="destructive" data-testid="import-error">
          <AlertTitle>실험을 불러오지 못했습니다</AlertTitle>
          <AlertDescription>
            <p>{error.message}</p>
            {error.details.length > 0 ? (
              <ul className="mt-1 list-disc pl-4 font-mono text-xs">
                {error.details.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            ) : null}
            <p className="mt-1">현재 설정은 변경되지 않았습니다.</p>
          </AlertDescription>
          <AlertAction>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="오류 닫기"
              onClick={onDismissError}
            >
              <XIcon />
            </Button>
          </AlertAction>
        </Alert>
      ) : null}
      {imported ? (
        <Alert data-testid="import-banner">
          <AlertTitle>
            {SOURCE_LABEL[imported.source]}에서 실험 설정을 불러왔습니다
            {imported.experiment.title
              ? ` — “${imported.experiment.title}”`
              : ""}
          </AlertTitle>
          <AlertDescription>
            <p>{describeExperiment(imported.experiment)}</p>
            <p>
              설정만 적용되었으며 자동으로 실행되지 않습니다. 같은 입력을 직접
              측정하려면 벤치마크 탭에서 <strong>실행</strong>을 누르세요.
            </p>
            {imported.experiment.results ? (
              <p>
                포함된 측정 결과(
                {new Date(
                  imported.experiment.results.measuredAt
                ).toLocaleString("ko-KR")}
                )는 <strong>‘가져온 결과’</strong>로 따로 표시됩니다. 입력
                데이터는 같아도 실행 시간은 기기마다 다를 수 있습니다.
              </p>
            ) : null}
            {imported.experiment.algorithmVersion !==
            ALGORITHM_IMPLEMENTATION_VERSION ? (
              <p className="text-destructive">
                주의: 이 실험은 알고리즘 구현 v
                {imported.experiment.algorithmVersion}에서 만들어졌습니다(현재 v
                {ALGORITHM_IMPLEMENTATION_VERSION}). 연산 횟수가 다를 수
                있습니다.
              </p>
            ) : null}
          </AlertDescription>
          <AlertAction>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="가져온 실험 닫기"
              onClick={dismiss}
            >
              <XIcon />
            </Button>
          </AlertAction>
        </Alert>
      ) : null}
    </>
  )
}
