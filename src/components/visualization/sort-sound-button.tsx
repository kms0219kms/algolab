import { useEffect, useState } from "react"
import { Volume2Icon, VolumeXIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { VALUE_RANGE } from "@/lib/random/datasets"
import type {
  PlaybackController,
  RunnerState,
} from "@/lib/visualization/playback"

function operationValue({ lastEvent, values }: RunnerState) {
  switch (lastEvent?.type) {
    case "compare":
    case "swap":
      return values[lastEvent.j]
    case "compareValue":
      return values[lastEvent.i]
    case "write":
      return lastEvent.value
  }
}

function playTone(context: AudioContext, output: AudioNode, value: number) {
  const now = context.currentTime
  const oscillator = context.createOscillator()
  const envelope = context.createGain()
  // Map the dataset range across three octaves, independent of input size.
  oscillator.frequency.value =
    165 * 2 ** ((3 * (value - 1)) / (VALUE_RANGE - 1))
  envelope.gain.setValueAtTime(0, now)
  envelope.gain.linearRampToValueAtTime(0.055, now + 0.004)
  envelope.gain.exponentialRampToValueAtTime(0.0001, now + 0.045)
  oscillator.connect(envelope).connect(output)
  oscillator.onended = () => {
    oscillator.disconnect()
    envelope.disconnect()
  }
  oscillator.start(now)
  oscillator.stop(now + 0.046)
}

export function SortSoundButton({
  controller,
}: {
  controller: PlaybackController | null
}) {
  const [context, setContext] = useState<AudioContext | null>(null)

  useEffect(
    () => () => {
      if (context) void context.close()
    },
    [context]
  )

  useEffect(() => {
    if (!context || !controller) return
    const channels = controller.runners.map((_, index) => {
      const channel = context.createStereoPanner()
      channel.pan.value = index === 0 ? -0.6 : 0.6
      channel.connect(context.destination)
      return channel
    })
    let lastTick = controller.tick
    let lastTone = -Infinity
    const unsubscribe = controller.subscribe(() => {
      if (lastTick === controller.tick) return
      lastTick = controller.tick
      if (context.state !== "running" || controller.finished) return
      if (
        controller.status === "running" &&
        context.currentTime - lastTone < 0.05
      )
        return
      for (const [index, runner] of controller.runners.entries()) {
        const value = operationValue(runner)
        if (value === undefined) continue
        playTone(context, channels[index], value)
        lastTone = context.currentTime
      }
    })
    const stopSweep = controller.onCompletionSweep((runnerIndex, index) => {
      if (index !== null && context.state === "running") {
        playTone(
          context,
          channels[runnerIndex],
          controller.runners[runnerIndex].values[index]
        )
      }
    })
    return () => {
      stopSweep()
      unsubscribe()
      channels.forEach((channel) => channel.disconnect())
    }
  }, [context, controller])

  function toggle() {
    if (context) {
      setContext(null)
      return
    }
    try {
      const audio = new AudioContext()
      setContext(audio)
      void audio.resume().catch(() => {
        if (audio.state === "closed") return
        setContext((current) => (current === audio ? null : current))
        toast.error("정렬 소리를 켤 수 없습니다.")
      })
    } catch {
      toast.error("이 브라우저에서 정렬 소리를 켤 수 없습니다.")
    }
  }

  return (
    <Button
      variant="outline"
      onClick={toggle}
      aria-label="정렬 소리"
      aria-pressed={!!context}
      title="막대 값이 클수록 높은 음이 납니다."
    >
      {context ? <Volume2Icon /> : <VolumeXIcon />}
      {context ? "소리 켜짐" : "소리 꺼짐"}
    </Button>
  )
}
