import { useAtom, useAtomValue } from "jotai"
import { DicesIcon } from "lucide-react"
import { useId, useState } from "react"
import { DistributionSelect } from "@/components/common/selects"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { DATASET_GENERATOR_VERSION } from "@/lib/random/datasets"
import { isValidSeed, randomSeed } from "@/lib/random/prng"
import { benchmarkRunAtom, distributionAtom, seedAtom } from "./atoms"

/** Shared dataset parameters: seed + distribution (used by both visualization and benchmark). */
export function DatasetControls() {
  const [seed, setSeed] = useAtom(seedAtom)
  const [distribution, setDistribution] = useAtom(distributionAtom)
  const running = useAtomValue(benchmarkRunAtom).status === "running"
  const [draft, setDraft] = useState(String(seed))
  const seedId = useId()
  const distId = useId()

  const [syncedSeed, setSyncedSeed] = useState(seed)
  if (syncedSeed !== seed) {
    setSyncedSeed(seed)
    setDraft(String(seed))
  }

  const commit = () => {
    const value = Number(draft.trim())
    if (draft.trim() !== "" && isValidSeed(value)) setSeed(value)
    else setDraft(String(seed))
  }
  const invalid = draft.trim() === "" || !isValidSeed(Number(draft.trim()))

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={seedId}>시드 (uint32)</Label>
        <div className="flex gap-1.5">
          <Input
            id={seedId}
            inputMode="numeric"
            value={draft}
            aria-invalid={invalid}
            aria-describedby={`${seedId}-hint`}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => e.key === "Enter" && commit()}
            disabled={running}
            className="w-36 font-mono"
            data-testid="seed-input"
          />
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="무작위 시드"
                  onClick={() => setSeed(randomSeed())}
                  disabled={running}
                />
              }
            >
              <DicesIcon />
            </TooltipTrigger>
            <TooltipContent>무작위 시드 생성</TooltipContent>
          </Tooltip>
        </div>
        <span id={`${seedId}-hint`} className="sr-only">
          0 이상 4294967295 이하의 정수
        </span>
      </div>
      <div className="flex w-48 flex-col gap-1.5">
        <Label htmlFor={distId}>입력 분포</Label>
        <DistributionSelect
          id={distId}
          value={distribution}
          onChange={setDistribution}
          disabled={running}
        />
      </div>
      <p className="pb-2 text-xs text-muted-foreground">
        Mulberry32 · 생성기 v{DATASET_GENERATOR_VERSION} — 같은 시드·분포·크기는
        어느 브라우저에서나 같은 배열을 만듭니다.
      </p>
    </div>
  )
}
