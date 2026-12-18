import { describe, expect, it } from "vitest"
import { runBenchmark } from "@/lib/benchmark/engine"
import type { BenchmarkConfig } from "@/lib/benchmark/types"
import { decodeBase64Url, encodeBase64Url } from "@/lib/serialization/base64url"
import {
  buildExperiment,
  configOnly,
  withoutSamples,
} from "@/lib/serialization/experiment"
import {
  CSV_HEADER,
  experimentFromJson,
  experimentToCsv,
  experimentToJson,
} from "@/lib/serialization/export"
import {
  ExperimentDecodeError,
  SHARE_LIMITS,
  decodeExperiment,
  encodeExperiment,
  gzip,
  readFragmentParam,
  type DecodeErrorCode,
} from "@/lib/serialization/fragment"
import type { Experiment } from "@/lib/serialization/schema"

const config: BenchmarkConfig = {
  algorithms: ["merge", "quick", "heap"],
  sizes: [100, 1000],
  distribution: "nearlySorted",
  seed: 4_000_000_000,
  repetitions: 5,
  warmup: 1,
  datasetGeneratorVersion: 1,
}

const base: Experiment = buildExperiment({
  config,
  title: "한글 제목 🚀 — «Unicode» test",
  visualization: { left: "quick", right: "merge", size: 48 },
})

function resultExperiment(): Experiment {
  const result = runBenchmark(
    { ...config, sizes: [50, 100], repetitions: 3 },
    {
      now: () => performance.now(),
      environment: {
        userAgent: "vitest",
        hardwareConcurrency: 4,
        crossOriginIsolated: false,
      },
    }
  )
  return buildExperiment({
    config: result.config,
    result,
    includeSamples: true,
    title: "결과",
  })
}

const utf8 = (s: string) => new TextEncoder().encode(s)
const b64 = (s: string) => encodeBase64Url(utf8(s))

async function expectCode(promise: Promise<unknown>, code: DecodeErrorCode) {
  await expect(promise).rejects.toBeInstanceOf(ExperimentDecodeError)
  await expect(promise).rejects.toMatchObject({ code })
}

describe("base64url", () => {
  it("round-trips arbitrary bytes of every length", () => {
    for (let len = 0; len < 64; len++) {
      const bytes = Uint8Array.from(
        { length: len },
        (_, i) => (i * 37 + len) & 255
      )
      const text = encodeBase64Url(bytes)
      expect(text).toMatch(/^[A-Za-z0-9_-]*$/)
      expect(Array.from(decodeBase64Url(text))).toEqual(Array.from(bytes))
    }
  })
  it("matches standard base64 without padding", () => {
    const bytes = utf8("any carnal pleas~?>")
    const std = Buffer.from(bytes)
      .toString("base64")
      .replace(/=+$/, "")
      .replaceAll("+", "-")
      .replaceAll("/", "_")
    expect(encodeBase64Url(bytes)).toBe(std)
  })
  it("rejects invalid input", () => {
    expect(() => decodeBase64Url("abc=")).toThrow()
    expect(() => decodeBase64Url("a")).toThrow()
    expect(() => decodeBase64Url("ab+/")).toThrow()
    expect(() => decodeBase64Url("한글")).toThrow()
    expect(() => decodeBase64Url("AB")).toThrow() // non-canonical trailing bits
  })
})

describe("fragment codec", () => {
  it("round-trips compressed and uncompressed configurations with Unicode", async () => {
    for (const encoding of ["json", "gzip"] as const) {
      const value = await encodeExperiment(base, { encoding })
      expect(value.startsWith(`v1.${encoding}.`)).toBe(true)
      expect(await decodeExperiment(value)).toEqual(base)
    }
  })

  it("round-trips results and auto-selects the shorter encoding", async () => {
    const exp = withoutSamples(resultExperiment())
    const auto = await encodeExperiment(exp)
    const json = await encodeExperiment(exp, { encoding: "json" })
    expect(auto.length).toBeLessThanOrEqual(json.length)
    expect(auto.startsWith("v1.gzip.")).toBe(true)
    expect(await decodeExperiment(auto)).toEqual(exp)
  })

  it("configOnly strips results", () => {
    expect(configOnly(resultExperiment()).results).toBeUndefined()
  })

  it("reads the parameter from a hash", () => {
    expect(readFragmentParam("#e=v1.json.abc")).toBe("v1.json.abc")
    expect(readFragmentParam("#x=1&e=v1.gzip.Zz")).toBe("v1.gzip.Zz")
    expect(readFragmentParam("#section")).toBeNull()
    expect(readFragmentParam("")).toBeNull()
  })

  it("rejects malformed envelopes", async () => {
    await expectCode(decodeExperiment("garbage"), "malformed")
    await expectCode(decodeExperiment("v1.json."), "malformed")
    await expectCode(decodeExperiment("v9.json.abcd"), "unsupportedEnvelope")
    await expectCode(decodeExperiment("v1.brotli.abcd"), "unsupportedEncoding")
  })

  it("rejects invalid Base64URL", async () => {
    await expectCode(decodeExperiment("v1.json.ab$d"), "invalidBase64")
    await expectCode(decodeExperiment("v1.json.a"), "invalidBase64")
  })

  it("rejects invalid compressed data", async () => {
    await expectCode(
      decodeExperiment(`v1.gzip.${b64("definitely not gzip")}`),
      "decompressionFailed"
    )
    const gz = await gzip(utf8(JSON.stringify(base)))
    const truncated = encodeBase64Url(gz.subarray(0, gz.length - 12))
    await expectCode(
      decodeExperiment(`v1.gzip.${truncated}`),
      "decompressionFailed"
    )
  })

  it("enforces the decompressed-size limit while streaming (gzip bomb)", async () => {
    const bomb = await gzip(
      new Uint8Array(SHARE_LIMITS.maxDecodedBytes * 8).fill(32)
    )
    const encoded = encodeBase64Url(bomb)
    expect(encoded.length).toBeLessThan(SHARE_LIMITS.maxEncodedChars)
    await expectCode(decodeExperiment(`v1.gzip.${encoded}`), "tooLarge")
  })

  it("enforces the encoded-size limit", async () => {
    await expectCode(
      decodeExperiment(
        `v1.json.${"A".repeat(SHARE_LIMITS.maxEncodedChars + 4)}`
      ),
      "tooLarge"
    )
  })

  it("rejects invalid UTF-8 and JSON", async () => {
    await expectCode(
      decodeExperiment(
        `v1.json.${encodeBase64Url(new Uint8Array([0xff, 0xfe, 0x7b]))}`
      ),
      "invalidUtf8"
    )
    await expectCode(
      decodeExperiment(`v1.json.${b64("{not json")}`),
      "invalidJson"
    )
  })

  it("rejects unsupported schema versions", async () => {
    await expectCode(
      decodeExperiment(
        `v1.json.${b64(JSON.stringify({ ...base, schemaVersion: 2 }))}`
      ),
      "unsupportedSchemaVersion"
    )
  })

  it("rejects schema violations and excessive workloads", async () => {
    const cases: unknown[] = [
      { ...base, seed: -1 },
      { ...base, seed: 2 ** 32 },
      { ...base, algorithms: ["bogo"] },
      { ...base, algorithms: [] },
      { ...base, sizes: [100, 100] },
      { ...base, sizes: [2_000_000] },
      { ...base, repetitions: 1000 },
      { ...base, datasetGeneratorVersion: 99 },
      { ...base, extra: "<script>alert(1)</script>" },
      { ...base, title: "x".repeat(500) },
      {
        ...base,
        algorithms: ["bubble", "selection", "insertion"],
        sizes: [20_000],
        repetitions: 50,
        warmup: 10,
      },
      { ...base, algorithms: ["bubble"], sizes: [50_000] },
      ["not", "an", "object"],
      null,
    ]
    for (const data of cases) {
      await expectCode(
        decodeExperiment(`v1.json.${b64(JSON.stringify(data))}`),
        "invalidSchema"
      )
    }
  })

  it("rejects results that do not match the configuration", async () => {
    const exp = resultExperiment()
    const tampered = {
      ...exp,
      results: {
        ...exp.results!,
        rows: [{ ...exp.results!.rows[0]!, algorithm: "bubble" }],
      },
    }
    await expectCode(
      decodeExperiment(`v1.json.${b64(JSON.stringify(tampered))}`),
      "invalidSchema"
    )
  })
})

describe("JSON and CSV export", () => {
  it("round-trips through the JSON export format", () => {
    const exp = resultExperiment()
    expect(experimentFromJson(experimentToJson(exp))).toEqual(exp)
    expect(experimentFromJson(JSON.stringify(exp))).toEqual(exp) // bare object also accepted
  })

  it("rejects invalid JSON imports", () => {
    expect(() => experimentFromJson("{")).toThrow(ExperimentDecodeError)
    expect(() =>
      experimentFromJson(
        JSON.stringify({
          format: "algolab-experiment",
          formatVersion: 1,
          exportedAt: new Date().toISOString(),
          experiment: {},
        })
      )
    ).toThrow(ExperimentDecodeError)
  })

  it("writes one CSV row per result with a header", () => {
    const exp = resultExperiment()
    const lines = experimentToCsv(exp).trim().split("\r\n")
    expect(lines[0]).toBe(CSV_HEADER.join(","))
    expect(lines).toHaveLength(1 + exp.results!.rows.length)
    expect(lines[1]!.split(",").length).toBe(CSV_HEADER.length)
  })
})
