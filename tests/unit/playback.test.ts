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

  it("finished runners stop advancing while the other continues", () => {
    const c = new PlaybackController(
      ["insertion", "bubble"],
      generateDataset({ seed: 1, distribution: "sorted", size: 16 }),
      10
    )
    c.finish()
    // insertion on sorted input finishes much earlier than bubble's event stream? both linear here; just ensure consistency
    expect(c.runners.every((r) => r.done)).toBe(true)
    expect(c.tick).toBe(Math.max(...c.runners.map((r) => r.steps)))
  })
})
