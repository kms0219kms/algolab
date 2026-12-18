import { useAtom, useAtomValue, useSetAtom, useStore } from "jotai"
import {
  FastForwardIcon,
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
  StepForwardIcon,
} from "lucide-react"
import { useEffect, useId, useMemo, type KeyboardEvent } from "react"
import { AlgorithmSelect } from "@/components/common/selects"
import { SortPane } from "@/components/visualization/sort-pane"
import { SortSoundButton } from "@/components/visualization/sort-sound-button"
import { VizLegend } from "@/components/visualization/viz-legend"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { useThrottledVersion } from "@/hooks/use-throttled-subscription"
import { LIMITS } from "@/lib/benchmark/limits"
import { datasetFingerprint, generateDataset } from "@/lib/random/datasets"
import { PlaybackController, SPEED_LIMITS } from "@/lib/visualization/playback"
import {
  loadVisualizationAtom,
  playbackSpeedAtom,
  playbackStatusAtom,
  vizConfigDirtyAtom,
  vizLeftAtom,
  vizRightAtom,
  vizSessionAtom,
  vizSizeAtom,
} from "./atoms"

const LOG_MAX = Math.log10(SPEED_LIMITS.max)
const speedToSlider = (speed: number) =>
  Math.round((Math.log10(speed) / LOG_MAX) * 100)
const sliderToSpeed = (pos: number) =>
  Math.max(1, Math.round(10 ** ((pos / 100) * LOG_MAX)))

const STATUS_LABEL = {
  idle: "준비",
  running: "재생 중",
  paused: "일시정지",
  completed: "완료",
} as const

export function VisualizationPanel() {
  const [left, setLeft] = useAtom(vizLeftAtom)
  const [right, setRight] = useAtom(vizRightAtom)
  const [size, setSize] = useAtom(vizSizeAtom)
  const [speed, setSpeed] = useAtom(playbackSpeedAtom)
  const session = useAtomValue(vizSessionAtom)
  const dirty = useAtomValue(vizConfigDirtyAtom)
  const loadSession = useSetAtom(loadVisualizationAtom)
  const [status, setStatus] = useAtom(playbackStatusAtom)
  const ids = { left: useId(), right: useId(), size: useId(), speed: useId() }

  useEffect(() => {
    if (!session) loadSession()
  }, [session, loadSession])

  const dataset = useMemo(
    () =>
      session
        ? generateDataset({
            seed: session.config.seed,
            distribution: session.config.distribution,
            size: session.config.size,
            generatorVersion: session.config.datasetGeneratorVersion,
          })
        : null,
    [session]
  )

  // The controller is derived from the immutable session snapshot; config edits never touch it.
  // Speed is a playback parameter (not experiment config), read once here and applied live below.
  const store = useStore()
  const controller = useMemo(
    () =>
      session && dataset
        ? new PlaybackController(
            [session.config.left, session.config.right],
            dataset,
            store.get(playbackSpeedAtom)
          )
        : null,
    [session, dataset, store]
  )
  useEffect(() => {
    if (!controller) return
    setStatus(controller.status)
    const off = controller.onStatus(setStatus)
    return () => {
      off()
      controller.dispose()
    }
  }, [controller, setStatus])

  useEffect(() => controller?.setSpeed(speed), [controller, speed])
  const subscribe = useMemo(
    () => (controller ? controller.subscribe.bind(controller) : null),
    [controller]
  )
  useThrottledVersion(subscribe, 8)

  const reducedMotion = useMemo(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    []
  )

  const toggle = () => {
    if (!controller) return
    if (controller.status === "running") controller.pause()
    else controller.play()
  }
  const onKeyDown = (e: KeyboardEvent) => {
    // Let form controls and buttons handle their own keys.
    if (
      e.target instanceof HTMLElement &&
      e.target.closest(
        "input, textarea, [role=slider], [role=combobox], [role=tab], button"
      )
    )
      return
    if (e.key === " ") {
      e.preventDefault()
      toggle()
    } else if (e.key === "ArrowRight") {
      e.preventDefault()
      controller?.step()
    }
  }

  return (
    <div className="flex flex-col gap-4" onKeyDown={onKeyDown}>
      <div className="grid gap-4 rounded-lg border p-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={ids.left}>왼쪽 알고리즘</Label>
          <AlgorithmSelect id={ids.left} value={left} onChange={setLeft} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={ids.right}>오른쪽 알고리즘</Label>
          <AlgorithmSelect id={ids.right} value={right} onChange={setRight} />
        </div>
        <div className="flex flex-col gap-2.5">
          <Label id={ids.size}>
            입력 크기{" "}
            <span className="ml-auto font-mono tabular-nums">{size}</span>
          </Label>
          <Slider
            aria-labelledby={ids.size}
            min={LIMITS.visualization.minSize}
            max={LIMITS.visualization.maxSize}
            step={1}
            value={size}
            onValueChange={(v) => typeof v === "number" && setSize(v)}
          />
        </div>
        <div className="flex flex-col gap-2.5">
          <Label id={ids.speed}>
            재생 속도{" "}
            <span className="ml-auto font-mono tabular-nums">
              {speed} 단계/초
            </span>
          </Label>
          <Slider
            aria-labelledby={ids.speed}
            aria-valuetext={`초당 ${speed} 단계`}
            min={0}
            max={100}
            step={1}
            value={speedToSlider(speed)}
            onValueChange={(v) =>
              typeof v === "number" && setSpeed(sliderToSpeed(v))
            }
          />
        </div>
      </div>

      <div
        className="flex flex-wrap items-center gap-2"
        role="toolbar"
        aria-label="재생 컨트롤"
      >
        <Button
          onClick={toggle}
          disabled={!controller || status === "completed"}
          data-testid="play-toggle"
        >
          {status === "running" ? <PauseIcon /> : <PlayIcon />}
          {status === "running"
            ? "일시정지"
            : status === "paused"
              ? "재개"
              : "시작"}
        </Button>
        <Button
          variant="outline"
          onClick={() => controller?.step()}
          disabled={!controller || status === "completed"}
          data-testid="step-button"
        >
          <StepForwardIcon />한 단계
        </Button>
        <Button
          variant="outline"
          onClick={() => controller?.finish()}
          disabled={!controller || status === "completed"}
        >
          <FastForwardIcon />
          끝까지
        </Button>
        <Button
          variant="outline"
          onClick={() => loadSession()}
          data-testid="reset-button"
        >
          <RotateCcwIcon />
          초기화{dirty ? " (새 설정 적용)" : ""}
        </Button>
        <SortSoundButton controller={controller} />
        <div className="ml-auto flex items-center gap-2 text-sm">
          <Badge
            variant={status === "running" ? "default" : "outline"}
            data-testid="playback-status"
          >
            {STATUS_LABEL[status]}
          </Badge>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            논리 단계 {controller?.tick ?? 0}
          </span>
        </div>
      </div>

      {dirty ? (
        <Alert>
          <AlertDescription>
            설정이 변경되었습니다. 현재 재생은 시작 시점의 설정 스냅샷을 그대로
            사용합니다. <strong>초기화</strong>를 누르면 새 설정이 적용됩니다.
          </AlertDescription>
        </Alert>
      ) : null}
      {reducedMotion ? (
        <p className="text-xs text-muted-foreground">
          동작 줄이기 설정이 감지되었습니다. ‘한 단계’ 버튼으로 직접 진행하는
          것을 권장합니다.
        </p>
      ) : null}

      {session && dataset ? (
        <p className="text-xs text-muted-foreground">
          두 알고리즘은 동일한 입력의 <strong>별도 복사본</strong>을 받습니다 ·
          n = {session.config.size} · 시드 {session.config.seed} · 데이터셋 지문{" "}
          <code className="font-mono" data-testid="viz-fingerprint">
            {datasetFingerprint(dataset)}
          </code>
        </p>
      ) : null}

      {controller ? (
        <div
          className="grid gap-4 rounded-lg lg:grid-cols-2"
          tabIndex={0}
          role="group"
          aria-label="시각화 영역 — Space: 재생/일시정지, 오른쪽 화살표: 한 단계"
        >
          <SortPane
            key={`${session?.id}-0`}
            controller={controller}
            index={0}
            side="왼쪽"
          />
          <SortPane
            key={`${session?.id}-1`}
            controller={controller}
            index={1}
            side="오른쪽"
          />
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">시각화를 준비하는 중…</p>
      )}

      <VizLegend />
      <p className="text-xs text-muted-foreground">
        재생은 <strong>논리 단계</strong> 단위로 동기화됩니다. 한 단계마다 두
        알고리즘이 각각 연산 이벤트 하나를 진행하므로, 먼저 끝나는 쪽은 “연산
        이벤트 수가 적은 쪽”이지 실제 실행 시간이 짧은 쪽이 아닙니다. 실제
        성능은 벤치마크 탭에서 측정하세요. 단축키: Space 재생/일시정지, → 한
        단계.
      </p>
    </div>
  )
}
