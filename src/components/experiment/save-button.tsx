import { useAtomValue } from "jotai"
import { SaveIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  benchmarkRunAtom,
  currentExperimentAtom,
  latestResultAtom,
} from "@/features/laboratory/atoms"
import { historyRepository } from "@/lib/storage/history"

export function SaveToHistoryButton() {
  const { experiment, hasResults } = useAtomValue(currentExperimentAtom)
  const latest = useAtomValue(latestResultAtom)
  const running = useAtomValue(benchmarkRunAtom).status === "running"
  const [savedFor, setSavedFor] = useState<object | null>(null)
  const [busy, setBusy] = useState(false)
  const alreadySaved = savedFor !== null && savedFor === latest

  const save = async () => {
    setBusy(true)
    try {
      await historyRepository.save(experiment)
      setSavedFor(latest)
      toast.success("이 브라우저의 로컬 기록에 저장했습니다.")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "저장하지 못했습니다.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button
      variant="outline"
      onClick={save}
      disabled={!hasResults || running || busy || alreadySaved}
      title={
        hasResults
          ? undefined
          : "현재 설정으로 완료된 측정이 있어야 저장할 수 있습니다."
      }
      data-testid="save-history"
    >
      <SaveIcon />
      {alreadySaved ? "저장됨" : "기록에 저장"}
    </Button>
  )
}
