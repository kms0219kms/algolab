import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useSetAtom } from "jotai"
import {
  DownloadIcon,
  FileJsonIcon,
  LinkIcon,
  RotateCcwIcon,
  Trash2Icon,
  UploadIcon,
} from "lucide-react"
import { useRef, useState } from "react"
import { toast } from "sonner"
import { ALGORITHMS } from "@/algorithms/registry"
import { PageHeader } from "@/components/layout/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { applyExperimentAtom } from "@/features/laboratory/atoms"
import { useHistory } from "@/features/experiment-history/use-history"
import { configOnly, withoutSamples } from "@/lib/serialization/experiment"
import {
  describeExperiment,
  downloadText,
  experimentFromFile,
  experimentToCsv,
  experimentToJson,
} from "@/lib/serialization/export"
import {
  SHARE_LIMITS,
  buildShareUrl,
  encodeExperiment,
} from "@/lib/serialization/fragment"
import type { Experiment } from "@/lib/serialization/schema"
import { historyRepository, type HistoryRecord } from "@/lib/storage/history"

export const Route = createFileRoute("/history")({
  head: () => ({ meta: [{ title: "실험 기록 · AlgoLab" }] }),
  component: HistoryPage,
})

function HistoryPage() {
  const { state, reload } = useHistory()
  const apply = useSetAtom(applyExperimentAtom)
  const navigate = useNavigate()
  const fileRef = useRef<HTMLInputElement>(null)
  const [importError, setImportError] = useState<string | null>(null)

  const restore = (experiment: Experiment) => {
    if (!apply(experiment, "history")) {
      toast.error("벤치마크가 실행 중이라 복원할 수 없습니다.")
      return
    }
    void navigate({ to: "/lab", search: { tab: "benchmark" } })
  }

  const remove = async (id: string) => {
    try {
      await historyRepository.delete(id)
      await reload()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "삭제하지 못했습니다.")
    }
  }

  const clearAll = async () => {
    try {
      await historyRepository.clear()
      await reload()
      toast.success("로컬 기록을 모두 삭제했습니다.")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "삭제하지 못했습니다.")
    }
  }

  const onImport = async (file: File) => {
    try {
      const experiment = await experimentFromFile(file)
      await historyRepository.save(experiment)
      setImportError(null)
      await reload()
      toast.success("JSON 실험을 검증한 뒤 기록에 추가했습니다.")
    } catch (e) {
      const details =
        e && typeof e === "object" && "details" in e && Array.isArray(e.details)
          ? ` (${e.details.join("; ")})`
          : ""
      setImportError(
        (e instanceof Error ? e.message : "가져오지 못했습니다.") + details
      )
    }
  }

  const hasRecords =
    state.status === "ready" &&
    (state.records.length > 0 || state.corrupt.length > 0)

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5 px-3 py-6 sm:px-6">
      <PageHeader
        title="실험 기록"
        description="이 브라우저의 IndexedDB에만 저장됩니다. 다른 기기와 동기화되지 않으며, 브라우저 데이터를 지우면 함께 삭제됩니다. 중요한 결과는 JSON으로 내보내 보관하세요."
        actions={
          <>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              aria-label="JSON 실험 파일 선택"
              data-testid="import-file"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) void onImport(file)
                e.target.value = ""
              }}
            />
            <Button variant="outline" onClick={() => fileRef.current?.click()}>
              <UploadIcon />
              JSON 가져오기
            </Button>
            <AlertDialog>
              <AlertDialogTrigger
                render={
                  <Button
                    variant="destructive"
                    disabled={!hasRecords}
                    data-testid="clear-history"
                  />
                }
              >
                <Trash2Icon />
                전체 삭제
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    로컬 기록을 모두 삭제할까요?
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    이 브라우저에 저장된 모든 실험이 삭제되며 되돌릴 수
                    없습니다.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>취소</AlertDialogCancel>
                  <AlertDialogAction
                    variant="destructive"
                    onClick={() => void clearAll()}
                    data-testid="confirm-clear"
                  >
                    모두 삭제
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        }
      />
      {importError ? (
        <Alert variant="destructive">
          <AlertTitle>가져오기 실패</AlertTitle>
          <AlertDescription>{importError}</AlertDescription>
        </Alert>
      ) : null}
      {state.status === "loading" ? (
        <p className="text-sm text-muted-foreground">기록을 불러오는 중…</p>
      ) : null}
      {state.status === "error" ? (
        <Alert variant="destructive">
          <AlertTitle>로컬 저장소를 사용할 수 없습니다</AlertTitle>
          <AlertDescription>
            {state.message} (사생활 보호 모드나 저장소 차단 설정에서는 기록
            기능이 동작하지 않을 수 있습니다.)
          </AlertDescription>
        </Alert>
      ) : null}
      {state.status === "ready" &&
      state.records.length === 0 &&
      state.corrupt.length === 0 ? (
        <div
          className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground"
          data-testid="history-empty"
        >
          저장된 실험이 없습니다. 실험실에서 벤치마크를 완료한 뒤{" "}
          <strong>기록에 저장</strong>을 누르세요.
        </div>
      ) : null}
      {state.status === "ready" && state.corrupt.length > 0 ? (
        <Alert variant="destructive">
          <AlertTitle>
            손상되었거나 호환되지 않는 기록 {state.corrupt.length}개
          </AlertTitle>
          <AlertDescription>
            <ul className="mt-1 flex flex-col gap-1">
              {state.corrupt.map((c) => (
                <li key={c.id} className="flex items-center gap-2">
                  <code className="truncate font-mono text-xs">{c.id}</code>
                  <span className="truncate text-xs">{c.reason}</span>
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => void remove(c.id)}
                  >
                    삭제
                  </Button>
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      ) : null}
      {state.status === "ready" && state.records.length > 0 ? (
        <ul
          className="flex flex-col divide-y rounded-lg border"
          data-testid="history-list"
        >
          {state.records.map((r) => (
            <HistoryItem
              key={r.id}
              record={r}
              onRestore={() => restore(r.experiment)}
              onDelete={() => void remove(r.id)}
            />
          ))}
        </ul>
      ) : null}
    </div>
  )
}

function HistoryItem({
  record,
  onRestore,
  onDelete,
}: {
  record: HistoryRecord
  onRestore: () => void
  onDelete: () => void
}) {
  const e = record.experiment
  const fastest = e.results?.rows
    .filter((r) => r.size === Math.max(...e.sizes))
    .sort((a, b) => a.median - b.median)[0]

  const copyLink = async () => {
    try {
      let encoded = await encodeExperiment(withoutSamples(e))
      let url = buildShareUrl(window.location.origin, "/lab", encoded)
      if (url.length > SHARE_LIMITS.urlBudget) {
        encoded = await encodeExperiment(configOnly(e))
        url = buildShareUrl(window.location.origin, "/lab", encoded)
        toast.info("결과를 포함하면 링크가 너무 길어 설정만 공유합니다.")
      }
      await navigator.clipboard.writeText(url)
      toast.success("공유 링크를 복사했습니다.")
    } catch {
      toast.error("링크를 만들거나 복사하지 못했습니다.")
    }
  }

  return (
    <li
      className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center"
      data-testid="history-item"
    >
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">
          {e.title || describeExperiment(e)}
        </p>
        {e.title ? (
          <p className="truncate text-xs text-muted-foreground">
            {describeExperiment(e)}
          </p>
        ) : null}
        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <span>{new Date(record.savedAt).toLocaleString("ko-KR")}</span>
          <span>
            · 반복 {e.repetitions} · 워밍업 {e.warmup}
          </span>
          {e.results ? (
            <Badge variant="secondary">결과 {e.results.rows.length}행</Badge>
          ) : (
            <Badge variant="outline">설정만</Badge>
          )}
          {fastest ? (
            <span>
              · n={fastest.size.toLocaleString()}에서 중앙값 최소:{" "}
              {ALGORITHMS[fastest.algorithm].info.name} ({fastest.median} ms)
            </span>
          ) : null}
        </p>
      </div>
      <div className="flex flex-wrap gap-1">
        <Button size="sm" onClick={onRestore} data-testid="history-restore">
          <RotateCcwIcon />
          복원
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => void copyLink()}
          aria-label="공유 링크 복사"
        >
          <LinkIcon />
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            downloadText(
              `algolab-${record.id.slice(0, 8)}.json`,
              experimentToJson(e),
              "application/json"
            )
          }
          aria-label="JSON 내보내기"
        >
          <FileJsonIcon />
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={!e.results}
          onClick={() =>
            downloadText(
              `algolab-${record.id.slice(0, 8)}.csv`,
              experimentToCsv(e),
              "text/csv;charset=utf-8"
            )
          }
          aria-label="CSV 내보내기"
        >
          <DownloadIcon />
          CSV
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={onDelete}
          aria-label="삭제"
          data-testid="history-delete"
        >
          <Trash2Icon />
        </Button>
      </div>
    </li>
  )
}
