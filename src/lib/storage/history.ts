import { validateExperiment } from "@/lib/serialization/fragment"
import type { Experiment } from "@/lib/serialization/schema"

/**
 * Local experiment history in IndexedDB. Local to this browser profile only —
 * not synchronized and not backed up.
 */
export const DB_NAME = "algolab"
export const DB_VERSION = 1
export const STORE = "experiments"

export interface HistoryRecord {
  id: string
  savedAt: string
  experiment: Experiment
}

/** A stored record that failed validation (corrupted or from an incompatible version). */
export interface CorruptRecord {
  id: string
  reason: string
}

export class StorageUnavailableError extends Error {
  constructor(message = "이 브라우저에서는 IndexedDB를 사용할 수 없습니다.") {
    super(message)
    this.name = "StorageUnavailableError"
  }
}

export class StorageQuotaError extends Error {
  constructor() {
    super("저장 공간이 부족합니다. 오래된 실험을 삭제한 뒤 다시 시도하세요.")
    this.name = "StorageQuotaError"
  }
}

function promisify<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () =>
      reject(request.error ?? new Error("IndexedDB request failed"))
  })
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error ?? new Error("Transaction aborted"))
    tx.onerror = () => reject(tx.error ?? new Error("Transaction failed"))
  })
}

function mapError(error: unknown): Error {
  if (error instanceof DOMException && error.name === "QuotaExceededError")
    return new StorageQuotaError()
  return error instanceof Error ? error : new Error(String(error))
}

export class HistoryRepository {
  private dbPromise: Promise<IDBDatabase> | null = null
  private readonly factory: () => IDBFactory | undefined

  constructor(
    factory: () => IDBFactory | undefined = () => globalThis.indexedDB
  ) {
    this.factory = factory
  }

  private open(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise
    const idb = this.factory()
    if (!idb) return Promise.reject(new StorageUnavailableError())
    this.dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      let request: IDBOpenDBRequest
      try {
        request = idb.open(DB_NAME, DB_VERSION)
      } catch {
        reject(new StorageUnavailableError())
        return
      }
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains(STORE)) {
          const store = db.createObjectStore(STORE, { keyPath: "id" })
          store.createIndex("savedAt", "savedAt")
        }
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () =>
        reject(new StorageUnavailableError(request.error?.message))
      request.onblocked = () =>
        reject(
          new StorageUnavailableError("다른 탭이 데이터베이스를 사용 중입니다.")
        )
    })
    this.dbPromise.catch(() => {
      this.dbPromise = null
    })
    return this.dbPromise
  }

  async save(experiment: Experiment): Promise<HistoryRecord> {
    const record: HistoryRecord = {
      id: crypto.randomUUID(),
      savedAt: new Date().toISOString(),
      experiment: validateExperiment(experiment),
    }
    try {
      const db = await this.open()
      const tx = db.transaction(STORE, "readwrite")
      tx.objectStore(STORE).put(record)
      await txDone(tx)
      return record
    } catch (error) {
      throw mapError(error)
    }
  }

  /** Lists records newest first. Invalid records are returned separately instead of crashing. */
  async list(): Promise<{
    records: HistoryRecord[]
    corrupt: CorruptRecord[]
  }> {
    const db = await this.open()
    const raw: unknown[] = await promisify(
      db.transaction(STORE, "readonly").objectStore(STORE).getAll()
    )
    const records: HistoryRecord[] = []
    const corrupt: CorruptRecord[] = []
    for (const item of raw) {
      const id =
        typeof item === "object" &&
        item !== null &&
        "id" in item &&
        typeof item.id === "string"
          ? item.id
          : null
      if (!id) continue
      try {
        if (
          typeof item !== "object" ||
          item === null ||
          !("savedAt" in item) ||
          typeof item.savedAt !== "string"
        )
          throw new Error("savedAt 누락")
        const experiment = validateExperiment(
          "experiment" in item ? item.experiment : undefined
        )
        records.push({ id, savedAt: item.savedAt, experiment })
      } catch (error) {
        corrupt.push({
          id,
          reason: error instanceof Error ? error.message : "알 수 없는 오류",
        })
      }
    }
    records.sort((a, b) => b.savedAt.localeCompare(a.savedAt))
    return { records, corrupt }
  }

  async get(id: string): Promise<HistoryRecord | null> {
    const list = await this.list()
    return list.records.find((r) => r.id === id) ?? null
  }

  async delete(id: string): Promise<void> {
    const db = await this.open()
    const tx = db.transaction(STORE, "readwrite")
    tx.objectStore(STORE).delete(id)
    await txDone(tx)
  }

  async clear(): Promise<void> {
    const db = await this.open()
    const tx = db.transaction(STORE, "readwrite")
    tx.objectStore(STORE).clear()
    await txDone(tx)
  }

  /** Test helper: inserts an arbitrary raw value (used to simulate corruption). */
  async putRaw(value: unknown): Promise<void> {
    const db = await this.open()
    const tx = db.transaction(STORE, "readwrite")
    tx.objectStore(STORE).put(value)
    await txDone(tx)
  }

  close(): void {
    void this.dbPromise?.then((db) => db.close())
    this.dbPromise = null
  }
}

export const historyRepository = new HistoryRepository()
