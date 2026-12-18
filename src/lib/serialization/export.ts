import { ALGORITHMS } from "@/algorithms/registry"
import { DISTRIBUTION_LABELS } from "@/lib/random/datasets"
import {
  ExperimentDecodeError,
  parseExperimentBytes,
  validateExperiment,
} from "./fragment"
import { EXPORT_FORMAT, ExportFileSchema, type Experiment } from "./schema"

export const MAX_IMPORT_FILE_BYTES = 1024 * 1024

export function experimentToJson(
  experiment: Experiment,
  exportedAt = new Date()
): string {
  return JSON.stringify(
    {
      format: EXPORT_FORMAT,
      formatVersion: 1,
      exportedAt: exportedAt.toISOString(),
      experiment,
    },
    null,
    2
  )
}

/** Parses an exported JSON file (or a bare experiment object). Throws ExperimentDecodeError. */
export function experimentFromJson(text: string): Experiment {
  if (new TextEncoder().encode(text).byteLength > MAX_IMPORT_FILE_BYTES)
    throw new ExperimentDecodeError("tooLarge")
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new ExperimentDecodeError("invalidJson")
  }
  const envelope = ExportFileSchema.safeParse(data)
  return validateExperiment(envelope.success ? envelope.data.experiment : data)
}

export async function experimentFromFile(file: Blob): Promise<Experiment> {
  if (file.size > MAX_IMPORT_FILE_BYTES)
    throw new ExperimentDecodeError("tooLarge")
  const bytes = new Uint8Array(await file.arrayBuffer())
  try {
    return experimentFromJson(
      new TextDecoder("utf-8", { fatal: true }).decode(bytes)
    )
  } catch (error) {
    if (error instanceof ExperimentDecodeError) throw error
    return parseExperimentBytes(bytes)
  }
}

function csvCell(value: string | number | boolean | undefined | null): string {
  if (value === undefined || value === null) return ""
  const s = String(value)
  // Neutralize spreadsheet formula injection and quote when necessary.
  const safe = /^[=+\-@\t\r]/.test(s) && typeof value === "string" ? `'${s}` : s
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

export const CSV_HEADER = [
  "algorithm",
  "algorithm_name",
  "size",
  "distribution",
  "seed",
  "dataset_generator_version",
  "algorithm_version",
  "repetitions",
  "batch_size",
  "median_ms",
  "mean_ms",
  "stddev_ms",
  "p25_ms",
  "p75_ms",
  "min_ms",
  "max_ms",
  "comparisons",
  "swaps",
  "writes",
  "low_confidence",
  "verified",
  "measured_at",
  "samples_ms",
] as const

export function experimentToCsv(experiment: Experiment): string {
  const lines = [CSV_HEADER.join(",")]
  for (const row of experiment.results?.rows ?? []) {
    lines.push(
      [
        row.algorithm,
        ALGORITHMS[row.algorithm].info.name,
        row.size,
        experiment.distribution,
        experiment.seed,
        experiment.datasetGeneratorVersion,
        experiment.algorithmVersion,
        row.count,
        row.batchSize,
        row.median,
        row.mean,
        row.stdDev,
        row.p25,
        row.p75,
        row.min,
        row.max,
        row.comparisons,
        row.swaps,
        row.writes,
        row.lowConfidence,
        row.verified,
        experiment.results?.measuredAt,
        row.samples?.join(" "),
      ]
        .map(csvCell)
        .join(",")
    )
  }
  return lines.join("\r\n") + "\r\n"
}

export function describeExperiment(e: Experiment): string {
  const names = e.algorithms.map((id) => ALGORITHMS[id].info.name).join(", ")
  return `${names} · ${DISTRIBUTION_LABELS[e.distribution]} · n = ${e.sizes.join(", ")} · seed ${e.seed}`
}

/** Triggers a browser download. Kept here so feature code doesn't duplicate Blob/URL handling. */
export function downloadText(
  filename: string,
  text: string,
  mime: string
): void {
  const blob = new Blob([text], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
