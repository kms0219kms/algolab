import { Base64UrlError, decodeBase64Url, encodeBase64Url } from "./base64url"
import {
  EXPERIMENT_SCHEMA_VERSION,
  ExperimentSchema,
  type Experiment,
} from "./schema"

/**
 * URL fragment codec:  #e=v1.<encoding>.<base64url>
 *   encoding = "json" (UTF-8 JSON) | "gzip" (gzip-compressed UTF-8 JSON via CompressionStream)
 * The fragment is never sent to a server, so no backend sees the experiment.
 */
export const FRAGMENT_PARAM = "e"
export const ENVELOPE_VERSION = "v1"
export type FragmentEncoding = "json" | "gzip"

export const SHARE_LIMITS = {
  /** Max accepted length of the encoded payload (characters after "v1.<enc>."). */
  maxEncodedChars: 24_000,
  /** Max decompressed / decoded JSON size in bytes, enforced while streaming. */
  maxDecodedBytes: 128 * 1024,
  /** Application-defined budget for generated share URLs (full URL length). */
  urlBudget: 6_000,
} as const

export type DecodeErrorCode =
  | "malformed"
  | "unsupportedEnvelope"
  | "unsupportedEncoding"
  | "tooLarge"
  | "invalidBase64"
  | "decompressionFailed"
  | "invalidUtf8"
  | "invalidJson"
  | "unsupportedSchemaVersion"
  | "invalidSchema"

const MESSAGES: Record<DecodeErrorCode, string> = {
  malformed: "공유 링크 형식이 올바르지 않습니다.",
  unsupportedEnvelope: "지원하지 않는 공유 링크 버전입니다.",
  unsupportedEncoding: "지원하지 않는 인코딩 방식입니다.",
  tooLarge: "공유 데이터가 허용된 크기를 초과합니다.",
  invalidBase64: "공유 데이터의 Base64URL 인코딩이 손상되었습니다.",
  decompressionFailed: "압축된 공유 데이터를 해제할 수 없습니다.",
  invalidUtf8: "공유 데이터가 올바른 UTF-8 텍스트가 아닙니다.",
  invalidJson: "공유 데이터가 올바른 JSON이 아닙니다.",
  unsupportedSchemaVersion: "지원하지 않는 실험 스키마 버전입니다.",
  invalidSchema: "실험 데이터가 검증 규칙을 통과하지 못했습니다.",
}

export class ExperimentDecodeError extends Error {
  readonly code: DecodeErrorCode
  readonly details: string[]
  constructor(code: DecodeErrorCode, details: string[] = []) {
    super(MESSAGES[code])
    this.name = "ExperimentDecodeError"
    this.code = code
    this.details = details
  }
}

type Bytes = Uint8Array<ArrayBuffer>

async function readLimited(
  stream: ReadableStream<Uint8Array<ArrayBuffer>>,
  maxBytes: number
): Promise<Bytes> {
  const reader = stream.getReader()
  const chunks: Bytes[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined)
      throw new ExperimentDecodeError("tooLarge")
    }
    chunks.push(value)
  }
  const out = new Uint8Array(total)
  let offset = 0
  for (const c of chunks) {
    out.set(c, offset)
    offset += c.byteLength
  }
  return out
}

function streamOf(bytes: Bytes): ReadableStream<BufferSource> {
  return new ReadableStream<BufferSource>({
    start(controller) {
      controller.enqueue(bytes)
      controller.close()
    },
  })
}

export async function gzip(bytes: Bytes): Promise<Bytes> {
  return readLimited(
    streamOf(bytes).pipeThrough(new CompressionStream("gzip")),
    Number.MAX_SAFE_INTEGER
  )
}

/** Decompresses gzip, aborting as soon as the output exceeds `maxBytes` (protects against gzip bombs). */
export async function gunzipLimited(
  bytes: Bytes,
  maxBytes: number
): Promise<Bytes> {
  try {
    return await readLimited(
      streamOf(bytes).pipeThrough(new DecompressionStream("gzip")),
      maxBytes
    )
  } catch (error) {
    if (error instanceof ExperimentDecodeError) throw error
    throw new ExperimentDecodeError("decompressionFailed")
  }
}

export function isCompressionSupported(): boolean {
  return (
    typeof CompressionStream === "function" &&
    typeof DecompressionStream === "function"
  )
}

export interface EncodeOptions {
  /** "auto" picks gzip only when it produces a shorter payload. */
  encoding?: FragmentEncoding | "auto"
}

/** Validates, normalizes and encodes an experiment into the fragment value (without "#e="). */
export async function encodeExperiment(
  experiment: Experiment,
  options: EncodeOptions = {}
): Promise<string> {
  const normalized = ExperimentSchema.parse(experiment)
  const json = new TextEncoder().encode(JSON.stringify(normalized))
  const plain = `${ENVELOPE_VERSION}.json.${encodeBase64Url(json)}`
  const mode = options.encoding ?? "auto"
  if (mode === "json" || !isCompressionSupported()) return plain
  const compressed = `${ENVELOPE_VERSION}.gzip.${encodeBase64Url(await gzip(json))}`
  if (mode === "gzip") return compressed
  return compressed.length < plain.length ? compressed : plain
}

export function buildShareUrl(
  origin: string,
  path: string,
  encoded: string
): string {
  return `${origin}${path}#${FRAGMENT_PARAM}=${encoded}`
}

/** Extracts the experiment parameter from a location hash. Returns null if absent. */
export function readFragmentParam(hash: string): string | null {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash
  if (!raw) return null
  const prefix = `${FRAGMENT_PARAM}=`
  // Parse manually; URLSearchParams would turn "+" into spaces.
  for (const part of raw.split("&")) {
    if (part.startsWith(prefix)) return part.slice(prefix.length)
  }
  return null
}

export async function decodeExperiment(value: string): Promise<Experiment> {
  if (value.length > SHARE_LIMITS.maxEncodedChars + 16)
    throw new ExperimentDecodeError("tooLarge")
  const parts = value.split(".")
  if (parts.length !== 3) throw new ExperimentDecodeError("malformed")
  const [envelope, encoding, payload] = parts as [string, string, string]
  if (envelope !== ENVELOPE_VERSION)
    throw new ExperimentDecodeError("unsupportedEnvelope", [
      envelope.slice(0, 16),
    ])
  if (encoding !== "json" && encoding !== "gzip")
    throw new ExperimentDecodeError("unsupportedEncoding", [
      encoding.slice(0, 16),
    ])
  if (payload.length === 0) throw new ExperimentDecodeError("malformed")
  if (payload.length > SHARE_LIMITS.maxEncodedChars)
    throw new ExperimentDecodeError("tooLarge")

  let bytes: Bytes
  try {
    bytes = decodeBase64Url(payload)
  } catch (error) {
    if (error instanceof Base64UrlError)
      throw new ExperimentDecodeError("invalidBase64")
    throw error
  }

  if (encoding === "gzip") {
    if (!isCompressionSupported())
      throw new ExperimentDecodeError("decompressionFailed", [
        "DecompressionStream unsupported",
      ])
    bytes = await gunzipLimited(bytes, SHARE_LIMITS.maxDecodedBytes)
  } else if (bytes.byteLength > SHARE_LIMITS.maxDecodedBytes) {
    throw new ExperimentDecodeError("tooLarge")
  }

  return parseExperimentBytes(bytes)
}

export function parseExperimentBytes(
  bytes: Uint8Array<ArrayBuffer>
): Experiment {
  let text: string
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes)
  } catch {
    throw new ExperimentDecodeError("invalidUtf8")
  }
  let data: unknown
  try {
    // JSON.parse only builds plain data; nothing from the payload is ever evaluated as code.
    data = JSON.parse(text)
  } catch {
    throw new ExperimentDecodeError("invalidJson")
  }
  return validateExperiment(data)
}

export function validateExperiment(data: unknown): Experiment {
  if (typeof data === "object" && data !== null && "schemaVersion" in data) {
    const version = data.schemaVersion
    if (version !== EXPERIMENT_SCHEMA_VERSION)
      throw new ExperimentDecodeError("unsupportedSchemaVersion", [
        String(version).slice(0, 16),
      ])
  }
  const parsed = ExperimentSchema.safeParse(data)
  if (!parsed.success) {
    throw new ExperimentDecodeError(
      "invalidSchema",
      parsed.error.issues
        .slice(0, 5)
        .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
    )
  }
  return parsed.data
}
