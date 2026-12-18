import { useAtomValue } from "jotai"
import { CheckIcon, CopyIcon, DownloadIcon, Share2Icon } from "lucide-react"
import { useEffect, useId, useState } from "react"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  benchmarkRunAtom,
  currentExperimentAtom,
} from "@/features/laboratory/atoms"
import { configOnly, withoutSamples } from "@/lib/serialization/experiment"
import { downloadText, experimentToJson } from "@/lib/serialization/export"
import {
  SHARE_LIMITS,
  buildShareUrl,
  encodeExperiment,
} from "@/lib/serialization/fragment"

type Mode = "config" | "results"

export function ShareDialog() {
  const { experiment, hasResults } = useAtomValue(currentExperimentAtom)
  const running = useAtomValue(benchmarkRunAtom).status === "running"
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<Mode>("config")
  const [title, setTitle] = useState("")
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const titleId = useId()
  const effectiveMode: Mode = hasResults ? mode : "config"

  useEffect(() => {
    if (!open) return
    let cancelled = false
    const base = {
      ...experiment,
      ...(title.trim() ? { title: title.trim() } : {}),
    }
    const target =
      effectiveMode === "results" ? withoutSamples(base) : configOnly(base)
    encodeExperiment(target)
      .then((encoded) => {
        if (cancelled) return
        setUrl(buildShareUrl(window.location.origin, "/lab", encoded))
        setError(null)
        setCopied(false)
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setUrl(null)
        setError(e instanceof Error ? e.message : String(e))
      })
    return () => {
      cancelled = true
    }
  }, [open, experiment, effectiveMode, title])

  const overBudget = url !== null && url.length > SHARE_LIMITS.urlBudget
  const encoding = url?.includes("#e=v1.gzip.") ? "gzip 압축" : "비압축 JSON"

  const copy = async () => {
    if (!url || overBudget) return
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      toast.success("공유 링크를 복사했습니다.")
    } catch {
      toast.error(
        "클립보드에 복사하지 못했습니다. 주소를 직접 선택해 복사하세요."
      )
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant="outline"
            disabled={running}
            data-testid="share-button"
          />
        }
      >
        <Share2Icon />
        공유
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>실험 공유</DialogTitle>
          <DialogDescription>
            실험 전체가 URL의 # 뒤(fragment)에 인코딩됩니다. 서버나
            데이터베이스에 저장되지 않으며, 생성된 배열은 포함하지 않고 시드와
            파라미터로 다시 만듭니다.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <RadioGroup
            value={effectiveMode}
            onValueChange={(v) =>
              setMode(v === "results" ? "results" : "config")
            }
            aria-label="공유 방식"
          >
            <label className="flex items-start gap-2 text-sm">
              <RadioGroupItem value="config" className="mt-0.5" />
              <span>
                <strong>설정만 공유</strong>
                <span className="block text-muted-foreground">
                  받는 사람이 같은 입력으로 직접 측정할 수 있습니다.
                </span>
              </span>
            </label>
            <label className="flex items-start gap-2 text-sm">
              <RadioGroupItem
                value="results"
                disabled={!hasResults}
                className="mt-0.5"
                data-testid="share-mode-results"
              />
              <span>
                <strong>설정 + 측정 결과 요약 공유</strong>
                <span className="block text-muted-foreground">
                  {hasResults
                    ? "중앙값·사분위수·연산 횟수 요약을 포함합니다(원시 표본 제외)."
                    : "현재 설정과 일치하는 완료된 측정이 없습니다."}
                </span>
              </span>
            </label>
          </RadioGroup>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={titleId}>제목 (선택, 최대 120자)</Label>
            <Input
              id={titleId}
              value={title}
              maxLength={120}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="예: 거의 정렬된 입력에서 삽입 정렬 vs 퀵 정렬"
            />
          </div>
          {error ? (
            <Alert variant="destructive">
              <AlertDescription>
                링크를 만들 수 없습니다: {error}
              </AlertDescription>
            </Alert>
          ) : null}
          {url ? (
            <div className="flex flex-col gap-1.5">
              <div className="flex gap-1.5">
                <Input
                  readOnly
                  value={overBudget ? "" : url}
                  aria-label="공유 URL"
                  className="font-mono text-xs"
                  onFocus={(e) => e.target.select()}
                  data-testid="share-url"
                />
                <Button
                  onClick={copy}
                  disabled={overBudget}
                  aria-label="링크 복사"
                >
                  {copied ? <CheckIcon /> : <CopyIcon />}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                {encoding} · {url.length.toLocaleString()}자 / 한도{" "}
                {SHARE_LIMITS.urlBudget.toLocaleString()}자
              </p>
            </div>
          ) : null}
          {overBudget ? (
            <Alert>
              <AlertDescription>
                링크가 너무 깁니다({url?.length.toLocaleString()}자).{" "}
                <strong>설정만 공유</strong>를 선택하거나 아래 JSON 내보내기를
                사용하세요.
              </AlertDescription>
            </Alert>
          ) : null}
          <p className="text-xs text-muted-foreground">
            Base64URL은 인코딩일 뿐 암호화가 아닙니다. 링크를 가진 누구나 내용을
            볼 수 있습니다. 받는 사람의 실행 시간은 기기에 따라 다를 수
            있습니다.
          </p>
          <div className="flex justify-end">
            <Button
              variant="outline"
              onClick={() => {
                const base = {
                  ...experiment,
                  ...(title.trim() ? { title: title.trim() } : {}),
                }
                downloadText(
                  `algolab-experiment-${experiment.seed}.json`,
                  experimentToJson(
                    effectiveMode === "results" ? base : configOnly(base)
                  ),
                  "application/json"
                )
              }}
            >
              <DownloadIcon />
              JSON 내보내기
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
