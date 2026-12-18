import { accumulateEvent, emptyCounts } from "@/algorithms/instrumentation"
import { ALGORITHMS } from "@/algorithms/registry"
import type {
  AlgorithmId,
  OperationCounts,
  SortEvent,
} from "@/algorithms/types"

/**
 * Framework-independent playback of instrumented sorts.
 * Events are pulled lazily from generators — never precomputed — so memory stays O(n).
 * High-frequency state lives here (not in React state / atoms); the UI subscribes and re-renders on its own cadence.
 */

export interface RunnerState {
  readonly algorithm: AlgorithmId
  readonly values: Float64Array
  readonly counts: Readonly<OperationCounts>
  readonly lastEvent: SortEvent | null
  /** Most recent highlight event (persistent context such as pivot / active range). */
  readonly highlight: Extract<SortEvent, { type: "highlight" }> | null
  readonly sorted: Uint8Array
  readonly steps: number
  readonly done: boolean
}

export class SortRunner implements RunnerState {
  readonly algorithm: AlgorithmId
  readonly values: Float64Array
  readonly counts: OperationCounts = emptyCounts()
  readonly sorted: Uint8Array
  lastEvent: SortEvent | null = null
  highlight: Extract<SortEvent, { type: "highlight" }> | null = null
  steps = 0
  done = false
  private readonly generator: Generator<SortEvent, void, void>

  constructor(algorithm: AlgorithmId, input: ArrayLike<number>) {
    this.algorithm = algorithm
    this.values = Float64Array.from(input) // each runner gets its own copy
    this.sorted = new Uint8Array(input.length)
    this.generator = ALGORITHMS[algorithm].instrumented(this.values)
  }

  /** Advances by one event. Returns false when already finished. */
  step(): boolean {
    if (this.done) return false
    const { value, done } = this.generator.next()
    if (done) {
      this.done = true
      return false
    }
    this.steps++
    this.lastEvent = value
    accumulateEvent(this.counts, value)
    switch (value.type) {
      case "highlight":
        this.highlight = value
        break
      case "sorted":
        for (const i of value.indices) this.sorted[i] = 1
        break
      case "complete":
        this.sorted.fill(1)
        this.highlight = null
        this.done = true
        break
      default:
        break
    }
    return true
  }
}

export type PlaybackStatus = "idle" | "running" | "paused" | "completed"

export interface Scheduler {
  request(callback: (time: number) => void): number
  cancel(handle: number): void
}

const rafScheduler: Scheduler = {
  request: (cb) => requestAnimationFrame(cb),
  cancel: (h) => cancelAnimationFrame(h),
}

export const SPEED_LIMITS = { min: 1, max: 2000 } as const
/** Upper bound on logical steps per animation frame, protecting the UI thread. */
const MAX_STEPS_PER_FRAME = 500

type SweepListener = (runnerIndex: number, position: number | null) => void

export class PlaybackController {
  runners: SortRunner[]
  status: PlaybackStatus = "idle"
  /** Logical steps (synchronized ticks) executed. */
  tick = 0
  private speed: number
  private handle: number | null = null
  private lastTime: number | null = null
  private carry = 0
  private readonly listeners = new Set<() => void>()
  private readonly statusListeners = new Set<(s: PlaybackStatus) => void>()
  private readonly sweepListeners = new Set<SweepListener>()
  private readonly sweepHandles = new Map<number, number>()
  private readonly scheduler: Scheduler

  constructor(
    algorithms: readonly AlgorithmId[],
    input: ArrayLike<number>,
    speed: number,
    scheduler: Scheduler = rafScheduler
  ) {
    this.runners = algorithms.map((a) => new SortRunner(a, input))
    this.speed = clampSpeed(speed)
    this.scheduler = scheduler
  }

  /** Called after every state change (possibly many times per second). */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Called only on status transitions (low frequency; safe to mirror into atoms). */
  onStatus(listener: (s: PlaybackStatus) => void): () => void {
    this.statusListeners.add(listener)
    return () => this.statusListeners.delete(listener)
  }

  /** One presentation-only pass over the final values. Null clears the last marker. */
  onCompletionSweep(listener: SweepListener): () => void {
    this.sweepListeners.add(listener)
    return () => this.sweepListeners.delete(listener)
  }

  get finished(): boolean {
    return this.runners.every((r) => r.done)
  }

  setSpeed(speed: number) {
    this.speed = clampSpeed(speed)
  }

  /** One synchronized logical step: every unfinished runner advances by exactly one event. */
  stepOnce(): boolean {
    if (this.finished) return false
    for (const [index, runner] of this.runners.entries()) {
      if (runner.done) continue
      runner.step()
      if (runner.done) this.startCompletionSweep(index)
    }
    this.tick++
    if (this.finished) this.setStatus("completed")
    return true
  }

  step() {
    if (this.status === "running") this.pause()
    if (this.stepOnce() && this.status === "idle") this.setStatus("paused")
    this.emit()
  }

  play() {
    if (this.finished || this.status === "running") return
    this.setStatus("running")
    this.lastTime = null
    this.carry = 0
    this.handle = this.scheduler.request(this.frame)
  }

  pause() {
    if (this.status !== "running") return
    this.stopLoop()
    this.setStatus("paused")
  }

  /** Runs to completion immediately (bounded by the visualization size limit). */
  finish() {
    if (this.finished) return
    this.stopLoop()
    while (this.stepOnce()) {
      /* advance */
    }
    this.emit()
  }

  dispose() {
    this.stopLoop()
    this.listeners.clear()
    this.statusListeners.clear()
    for (const handle of this.sweepHandles.values())
      this.scheduler.cancel(handle)
    this.sweepHandles.clear()
    this.sweepListeners.clear()
  }

  private frame = (time: number) => {
    this.handle = null
    if (this.status !== "running") return
    const dt =
      this.lastTime === null ? 1000 / 60 : Math.min(time - this.lastTime, 250)
    this.lastTime = time
    this.carry += (dt * this.speed) / 1000
    let steps = Math.min(Math.floor(this.carry), MAX_STEPS_PER_FRAME)
    this.carry -= Math.floor(this.carry)
    while (steps-- > 0 && this.stepOnce()) {
      /* advance */
    }
    this.emit()
    if (this.status === "running")
      this.handle = this.scheduler.request(this.frame)
  }

  private startCompletionSweep(runnerIndex: number) {
    const length = this.runners[runnerIndex].values.length
    if (!length || !this.sweepListeners.size) return
    const interval = Math.min(90, Math.max(20, 1200 / length))
    let index = 0
    let nextTime = 0
    const advance = (time: number) => {
      if (time >= nextTime) {
        const position = index < length ? index : null
        for (const listener of this.sweepListeners)
          listener(runnerIndex, position)
        if (position === null) {
          this.sweepHandles.delete(runnerIndex)
          return
        }
        index++
        nextTime = time + interval
      }
      this.sweepHandles.set(runnerIndex, this.scheduler.request(advance))
    }
    this.sweepHandles.set(runnerIndex, this.scheduler.request(advance))
  }

  private stopLoop() {
    if (this.handle !== null) this.scheduler.cancel(this.handle)
    this.handle = null
  }

  private setStatus(status: PlaybackStatus) {
    if (this.status === status) return
    this.status = status
    if (status === "completed") this.stopLoop()
    for (const l of this.statusListeners) l(status)
  }

  private emit() {
    for (const l of this.listeners) l()
  }
}

function clampSpeed(speed: number): number {
  if (!Number.isFinite(speed)) return SPEED_LIMITS.min
  return Math.min(SPEED_LIMITS.max, Math.max(SPEED_LIMITS.min, speed))
}

export function describeEvent(
  event: SortEvent | null,
  values: ArrayLike<number>
): string {
  if (!event) return "대기 중"
  switch (event.type) {
    case "compare":
      return `비교: ${cell(event.i)} (${values[event.i]}) ↔ ${cell(event.j)} (${values[event.j]})`
    case "compareValue":
      return `비교: ${cell(event.i)} (${values[event.i]}) ↔ 기준값 ${event.value}`
    case "swap":
      return `교환: ${cell(event.i)} ⇄ ${cell(event.j)}`
    case "write":
      return `쓰기: ${cell(event.i)} ← ${event.value}`
    case "highlight":
      return `표시: ${event.label}`
    case "sorted":
      return event.indices.length === 1
        ? `확정: ${cell(event.indices[0])}`
        : `확정: ${event.indices.length}개 원소`
    case "complete":
      return "완료"
  }
}

/**
 * Displayed pseudocode follows Cambridge IGCSE conventions (one-based `Values` array),
 * while events carry zero-based indices.
 */
function cell(index: number): string {
  return `Values[${index + 1}]`
}
