import { useAtom, useAtomValue } from "jotai"
import { CircleStopIcon, PlayIcon } from "lucide-react"
import { Suspense, lazy, useEffect, useId, useMemo, useState } from "react"
import { ALGORITHMS, ALGORITHM_LIST } from "@/algorithms/registry"
import {
  ALGORITHM_COLOR_VAR,
  ALGORITHM_MARKER,
} from "@/components/common/algorithm-style"
import { MarkerIcon } from "@/components/common/marker"
import { MethodologyNote } from "@/components/benchmark/methodology-note"
import {
  pointsFromImported,
  pointsFromLocal,
} from "@/components/benchmark/result-model"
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
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@/components/ui/progress"
import { LIMITS, formatWork } from "@/lib/benchmark/limits"
import {
  benchAlgorithmsAtom,
  benchSizesAtom,
  benchmarkRunAtom,
  importedExperimentAtom,
  latestResultAtom,
  repetitionsAtom,
  warmupAtom,
  workloadAtom,
} from "./atoms"
import { useBenchmarkRunner } from "./use-benchmark-runner"

// Recharts is only needed once results exist, so it is loaded on demand.
const ResultsView = lazy(() =>
  import("@/components/benchmark/results-view").then((m) => ({
    default: m.ResultsView,
  }))
)

const PRESETS: { label: string; sizes: number[] }[] = [
  { label: "소규모", sizes: [100, 200, 400, 800, 1600] },
  { label: "중간", sizes: [1000, 2000, 4000, 8000] },
  {
    label: "대규모 (n log n 전용)",
    sizes: [10_000, 50_000, 100_000, 250_000, 500_000],
  },
]

const PHASE_LABEL = {
  generate: "입력 생성",
  count: "연산 횟수 계측",
  warmup: "워밍업",
  measure: "시간 측정",
  done: "마무리",
} as const

export function parseSizes(text: string): number[] | null {
  const parts = text
    .split(/[\s,]+/)
    .map((s) => s.trim().replaceAll("_", ""))
    .filter(Boolean)
  if (parts.length === 0) return null
  const values = parts.map(Number)
  if (values.some((v) => !Number.isInteger(v) || v < 1)) return null
  return [...new Set(values)].sort((a, b) => a - b)
}

export function BenchmarkPanel() {
  const [algorithms, setAlgorithms] = useAtom(benchAlgorithmsAtom)
  const [sizes, setSizes] = useAtom(benchSizesAtom)
  const [repetitions, setRepetitions] = useAtom(repetitionsAtom)
  const [warmup, setWarmup] = useAtom(warmupAtom)
  const workload = useAtomValue(workloadAtom)
  const run = useAtomValue(benchmarkRunAtom)
  const latest = useAtomValue(latestResultAtom)
  const imported = useAtomValue(importedExperimentAtom)
  const { start, cancel } = useBenchmarkRunner()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [sizesDraft, setSizesDraft] = useState(sizes.join(", "))
  const [sizesError, setSizesError] = useState(false)
  const ids = { sizes: useId(), reps: useId(), warmup: useId() }
  const running = run.status === "running"

  // Re-sync the text draft when sizes change externally (preset, import) — "adjust state during render" pattern.
  const [syncedSizes, setSyncedSizes] = useState(sizes)
  if (syncedSizes !== sizes) {
    setSyncedSizes(sizes)
    setSizesDraft(sizes.join(", "))
  }

  const commitSizes = () => {
    const parsed = parseSizes(sizesDraft)
    setSizesError(parsed === null)
    if (parsed) setSizes(parsed)
  }

  const onRun = () => {
    if (workload.level === "warn") setConfirmOpen(true)
    else start()
  }

  const localPoints = useMemo(
    () => (latest ? pointsFromLocal(latest) : []),
    [latest]
  )
  const importedPoints = useMemo(
    () =>
      imported?.experiment.results
        ? pointsFromImported(imported.experiment.results)
        : [],
    [imported]
  )

  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!running) return
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [running])

  const progress =
    run.status === "running" || run.status === "cancelled" ? run.progress : null
  const pct = progress
    ? Math.round(
        (100 * progress.completedSteps) / Math.max(1, progress.totalSteps)
      )
    : 0

  return (
    <div className="flex flex-col gap-5">
      <fieldset
        disabled={running}
        className="grid gap-4 rounded-lg border p-3 lg:grid-cols-[1fr_1fr]"
      >
        <legend className="sr-only">벤치마크 설정</legend>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium" id="bench-algos">
            알고리즘 (최대 {LIMITS.maxAlgorithms})
          </span>
          <div
            role="group"
            aria-labelledby="bench-algos"
            className="grid grid-cols-2 gap-2 sm:grid-cols-3"
          >
            {ALGORITHM_LIST.map(({ info }) => {
              const checked = algorithms.includes(info.id)
              return (
                <label
                  key={info.id}
                  className="flex items-center gap-2 rounded-md border px-2 py-1.5 text-sm has-data-checked:bg-muted"
                >
                  <Checkbox
                    checked={checked}
                    disabled={running}
                    onCheckedChange={(c) =>
                      setAlgorithms((prev) =>
                        c
                          ? ALGORITHM_LIST.map((a) => a.info.id).filter(
                              (id) => id === info.id || prev.includes(id)
                            )
                          : prev.filter((x) => x !== info.id)
                      )
                    }
                    data-testid={`bench-algo-${info.id}`}
                  />
                  <MarkerIcon
                    shape={ALGORITHM_MARKER[info.id]}
                    color={ALGORITHM_COLOR_VAR[info.id]}
                  />
                  <span className="truncate">{info.name}</span>
                  <span className="ml-auto font-mono text-[10px] text-muted-foreground">
                    {info.workloadClass === "quadratic" ? "n²" : "n log n"}
                  </span>
                </label>
              )
            })}
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={ids.sizes}>
              입력 크기 (쉼표로 구분, 최대 {LIMITS.maxSizes}개)
            </Label>
            <Input
              id={ids.sizes}
              value={sizesDraft}
              onChange={(e) => setSizesDraft(e.target.value)}
              onBlur={commitSizes}
              onKeyDown={(e) => e.key === "Enter" && commitSizes()}
              aria-invalid={sizesError}
              className="font-mono"
              data-testid="sizes-input"
            />
            {sizesError ? (
              <p className="text-xs text-destructive">
                1 이상의 정수를 쉼표로 구분해 입력하세요.
              </p>
            ) : null}
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <Button
                  key={p.label}
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => setSizes(p.sizes)}
                >
                  {p.label}
                </Button>
              ))}
            </div>
          </div>
          <div className="flex gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={ids.reps}>반복 (측정 표본)</Label>
              <Input
                id={ids.reps}
                type="number"
                min={LIMITS.minRepetitions}
                max={LIMITS.maxRepetitions}
                value={repetitions}
                onChange={(e) =>
                  setRepetitions(
                    clampInt(
                      e.target.value,
                      LIMITS.minRepetitions,
                      LIMITS.maxRepetitions,
                      repetitions
                    )
                  )
                }
                className="w-24 font-mono"
                data-testid="repetitions-input"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={ids.warmup}>워밍업</Label>
              <Input
                id={ids.warmup}
                type="number"
                min={0}
                max={LIMITS.maxWarmup}
                value={warmup}
                onChange={(e) =>
                  setWarmup(
                    clampInt(e.target.value, 0, LIMITS.maxWarmup, warmup)
                  )
                }
                className="w-24 font-mono"
              />
            </div>
          </div>
        </div>
      </fieldset>

      <div className="flex flex-col gap-2" aria-live="polite">
        <p className="text-sm text-muted-foreground">
          예상 작업량: 약{" "}
          <span className="font-mono text-foreground">
            {formatWork(workload.estimatedWork)}
          </span>{" "}
          기본 연산 (시간 예측이 아닌 규모 추정치)
        </p>
        {workload.errors.length > 0 ? (
          <Alert variant="destructive">
            <AlertTitle>실행할 수 없는 설정</AlertTitle>
            <AlertDescription>
              <ul className="list-disc pl-4">
                {workload.errors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        ) : null}
        {workload.warnings.length > 0 ? (
          <Alert>
            <AlertTitle>주의</AlertTitle>
            <AlertDescription>
              <ul className="list-disc pl-4">
                {workload.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {running ? (
          <Button
            variant="destructive"
            onClick={cancel}
            data-testid="cancel-benchmark"
          >
            <CircleStopIcon />
            취소
          </Button>
        ) : (
          <Button
            onClick={onRun}
            disabled={workload.level === "blocked"}
            data-testid="run-benchmark"
          >
            <PlayIcon />
            {imported && !latest ? "같은 설정으로 다시 측정" : "벤치마크 실행"}
          </Button>
        )}
        <span className="text-xs text-muted-foreground">
          측정은 별도 Worker에서 실행되어 화면이 멈추지 않습니다. 취소하면
          Worker를 즉시 종료합니다.
        </span>
      </div>

      {running ? (
        <div className="flex flex-col gap-1" data-testid="benchmark-progress">
          <Progress value={pct}>
            <ProgressLabel>
              {progress?.phase ? PHASE_LABEL[progress.phase] : "준비 중"}
              {progress?.algorithm
                ? ` · ${ALGORITHMS[progress.algorithm].info.name}`
                : ""}
              {progress?.size ? ` · n = ${progress.size.toLocaleString()}` : ""}
            </ProgressLabel>
            <ProgressValue />
          </Progress>
          <span className="text-xs text-muted-foreground tabular-nums">
            경과 {Math.max(0, Math.round((now - run.startedAt) / 1000))}초
          </span>
        </div>
      ) : null}
      {run.status === "cancelled" ? (
        <Alert data-testid="benchmark-cancelled">
          <AlertTitle>측정이 취소되었습니다</AlertTitle>
          <AlertDescription>
            {progress ? `${pct}% 진행 후 중단했습니다. ` : ""}부분 결과는
            저장하지 않습니다
            {latest ? " — 아래는 이전에 완료된 측정입니다" : ""}.
          </AlertDescription>
        </Alert>
      ) : null}
      {run.status === "error" ? (
        <Alert variant="destructive">
          <AlertTitle>측정 중 오류가 발생했습니다</AlertTitle>
          <AlertDescription>{run.message}</AlertDescription>
        </Alert>
      ) : null}
      {run.status === "completed" ? (
        <p className="text-sm" data-testid="benchmark-completed">
          ✓ 측정 완료 ·{" "}
          {new Date(run.result.finishedAt).toLocaleString("ko-KR")} · 타이머
          해상도 약 {run.result.environment.timerResolutionMs.toPrecision(2)} ms
          {run.result.environment.crossOriginIsolated
            ? " (교차 출처 격리됨)"
            : ""}
        </p>
      ) : null}

      {localPoints.length > 0 || importedPoints.length > 0 ? (
        <Suspense
          fallback={
            <p className="text-sm text-muted-foreground">차트를 불러오는 중…</p>
          }
        >
          <ResultsView local={localPoints} imported={importedPoints} />
        </Suspense>
      ) : (
        <div
          className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground"
          data-testid="benchmark-empty"
        >
          아직 측정 결과가 없습니다. 설정을 확인한 뒤{" "}
          <strong>벤치마크 실행</strong>을 누르세요.
        </div>
      )}

      <MethodologyNote />

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>무거운 실험입니다</AlertDialogTitle>
            <AlertDialogDescription>
              예상 작업량이 약 {formatWork(workload.estimatedWork)} 연산입니다.
              기기에 따라 오래 걸리고 CPU를 많이 사용할 수 있습니다. 실행 중에는
              언제든 취소할 수 있습니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>돌아가기</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setConfirmOpen(false)
                start()
              }}
            >
              실행
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function clampInt(
  text: string,
  min: number,
  max: number,
  fallback: number
): number {
  const v = Number(text)
  if (!Number.isFinite(v)) return fallback
  return Math.min(max, Math.max(min, Math.round(v)))
}
