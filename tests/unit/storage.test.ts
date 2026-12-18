import "fake-indexeddb/auto"
import { afterEach, describe, expect, it } from "vitest"
import { buildExperiment } from "@/lib/serialization/experiment"
import {
  HistoryRepository,
  StorageUnavailableError,
} from "@/lib/storage/history"

const experiment = buildExperiment({
  config: {
    algorithms: ["merge"],
    sizes: [100],
    distribution: "uniform",
    seed: 1,
    repetitions: 3,
    warmup: 0,
    datasetGeneratorVersion: 1,
  },
  title: "저장 테스트",
})

let repo = new HistoryRepository()

afterEach(async () => {
  await repo.clear()
  repo.close()
  repo = new HistoryRepository()
})

describe("HistoryRepository", () => {
  it("saves, lists, gets and deletes experiments", async () => {
    const a = await repo.save(experiment)
    await new Promise((r) => setTimeout(r, 5))
    const b = await repo.save({ ...experiment, seed: 2 })
    const { records, corrupt } = await repo.list()
    expect(corrupt).toEqual([])
    expect(records.map((r) => r.id)).toEqual([b.id, a.id]) // newest first
    expect((await repo.get(a.id))?.experiment).toEqual(experiment)
    await repo.delete(a.id)
    expect((await repo.list()).records.map((r) => r.id)).toEqual([b.id])
  })

  it("clears all records", async () => {
    await repo.save(experiment)
    await repo.clear()
    expect((await repo.list()).records).toEqual([])
  })

  it("reports corrupted records without failing", async () => {
    await repo.save(experiment)
    await repo.putRaw({
      id: "broken",
      savedAt: "2026-01-01T00:00:00.000Z",
      experiment: { schemaVersion: 1, seed: "x" },
    })
    await repo.putRaw({ id: "noDate", experiment })
    const { records, corrupt } = await repo.list()
    expect(records).toHaveLength(1)
    expect(corrupt.map((c) => c.id).sort()).toEqual(["broken", "noDate"])
  })

  it("refuses to save invalid experiments", async () => {
    await expect(repo.save({ ...experiment, seed: -5 })).rejects.toThrow()
  })

  it("fails gracefully when IndexedDB is unavailable", async () => {
    const missing = new HistoryRepository(() => undefined)
    await expect(missing.list()).rejects.toBeInstanceOf(StorageUnavailableError)
  })
})
