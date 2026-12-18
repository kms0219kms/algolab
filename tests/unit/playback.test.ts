import { describe, expect, it } from "vitest"
import {
  PlaybackController,
  type Scheduler,
} from "@/lib/visualization/playback"
import { generateDataset } from "@/lib/random/datasets"

function manualScheduler() {
  const queue = new Map<number, (t: number) => void>()
  let id = 0
  const scheduler: Scheduler = {
    request: (cb) => {
      queue.set(++id, cb)
      return id
    },
    cancel: (h) => void queue.delete(h),
  }
  const flush = (time: number) => {
    const callbacks = [...queue.values()]
    queue.clear()
    for (const cb of callbacks) cb(time)
  }
  return { scheduler, flush, pending: () => queue.size }
}

describe("PlaybackController", () => {
  const data = generateDataset({ seed: 3, distribution: "uniform", size: 32 })

  it("steps both runners in lockstep and gives each its own copy", () => {
    const c = new PlaybackController(
      ["bubble", "merge"],
      data,
      10,
      manualScheduler().scheduler
    )
    c.step()
    expect(c.tick).toBe(1)
    expect(c.runners[0]!.steps).toBe(1)
    expect(c.runners[1]!.steps).toBe(1)
    expect(c.status).toBe("paused")
    expect(c.runners[0]!.values).not.toBe(c.runners[1]!.values)
  })

  it("plays according to speed, pauses, and completes", () => {
    const s = manualScheduler()
    const statuses: string[] = []
    const c = new PlaybackController(
      ["insertion", "quick"],
      data,
      60,
      s.scheduler
    )
    c.onStatus((st) => statuses.push(st))
    c.play()
    s.flush(0) // first frame assumes 1/60 s → 1 step
    expect(c.tick).toBe(1)
    s.flush(100) // +100 ms at 60 steps/s → 6 steps
    expect(c.tick).toBe(7)
    c.pause()
    expect(s.pending()).toBe(0)
    c.finish()
    expect(c.finished).toBe(true)
    expect(statuses).toEqual(["running", "paused", "completed"])
    for (const r of c.runners) {
      const values = Array.from(r.values)
      expect(values).toEqual([...values].sort((a, b) => a - b))
      expect(r.sorted.every((x) => x === 1)).toBe(true)
    }
  })

  it.each(["play", "step", "finish"] as const)(
    "sweeps every result index exactly once after %s completes",
    (mode) => {
      const clock = manualScheduler()
      const c = new PlaybackController(
        ["insertion", "merge"],
        [4, 2, 3, 1],
        2000,
        clock.scheduler
      )
      const positions: (number | null)[][] = [[], []]
      c.onCompletionSweep((runner, index) => {
        expect(c.runners[runner].done).toBe(true)
        positions[runner].push(index)
      })
      let time = 0
      c[mode]()
      while (!c.finished) {
        if (mode === "step") c.step()
        else clock.flush((time += 100))
      }
      const finalTick = c.tick
      c.finish()
      while (clock.pending()) clock.flush((time += 100))
      for (const pass of positions) expect(pass).toEqual([0, 1, 2, 3, null])
      expect(c.tick).toBe(finalTick)
    }
  )

  it("cancels the final sweep when the session is disposed", () => {
    const clock = manualScheduler()
    const c = new PlaybackController(["bubble"], [2, 1], 60, clock.scheduler)
    const positions: (number | null)[] = []
    c.onCompletionSweep((_, index) => positions.push(index))
    c.finish()
    clock.flush(0)
    c.dispose()
    expect(clock.pending()).toBe(0)
    expect(positions).toEqual([0])
  })

  it.each([true, false])(
    "starts the faster panel's sweep while its peer keeps sorting (left first: %s)",
    (leftFirst) => {
      const clock = manualScheduler()
      const c = new PlaybackController(
        leftFirst ? ["insertion", "selection"] : ["selection", "insertion"],
        generateDataset({ seed: 1, distribution: "sorted", size: 32 }),
        60,
        clock.scheduler
      )
      const fast = leftFirst ? 0 : 1
      const slow = 1 - fast
      const firstBars: number[] = []
      c.onCompletionSweep((runner, index) => {
        if (index === 0) firstBars.push(runner)
      })
      c.play()
      let time = 0
      while (!c.runners[fast].done) clock.flush((time += 17))
      const steps = c.runners[slow].steps
      clock.flush((time += 17))
      expect(firstBars).toEqual([fast])
      expect(c.runners[slow].done).toBe(false)
      expect(c.runners[slow].steps).toBeGreaterThan(steps)
      c.finish()
      while (clock.pending()) clock.flush((time += 100))
      expect(firstBars).toEqual([fast, slow])
    }
  )
})
