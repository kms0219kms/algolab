/** Descriptive statistics for benchmark samples. Pure functions; no React/DOM. */

export interface SampleSummary {
  count: number
  mean: number
  median: number
  /** Sample standard deviation (n − 1 denominator); 0 when count < 2. */
  stdDev: number
  min: number
  max: number
  p25: number
  p75: number
  iqr: number
  /** Coefficient of variation = stdDev / mean (0 when mean is 0). */
  cv: number
}

export function mean(values: readonly number[]): number {
  if (values.length === 0) return Number.NaN
  let sum = 0
  for (const v of values) sum += v
  return sum / values.length
}

export function sampleStdDev(values: readonly number[]): number {
  if (values.length < 2) return 0
  const m = mean(values)
  let acc = 0
  for (const v of values) acc += (v - m) ** 2
  return Math.sqrt(acc / (values.length - 1))
}

/**
 * Quantile with linear interpolation between closest ranks (Hyndman & Fan type 7, the default in R / NumPy).
 * `sorted` must be ascending.
 */
export function quantileSorted(sorted: readonly number[], q: number): number {
  if (sorted.length === 0) return Number.NaN
  if (q <= 0) return sorted[0] as number
  if (q >= 1) return sorted[sorted.length - 1] as number
  const pos = (sorted.length - 1) * q
  const lo = Math.floor(pos)
  const hi = Math.ceil(pos)
  const a = sorted[lo] as number
  const b = sorted[hi] as number
  return a + (b - a) * (pos - lo)
}

export function summarize(values: readonly number[]): SampleSummary {
  if (values.length === 0) {
    return {
      count: 0,
      mean: NaN,
      median: NaN,
      stdDev: NaN,
      min: NaN,
      max: NaN,
      p25: NaN,
      p75: NaN,
      iqr: NaN,
      cv: NaN,
    }
  }
  const sorted = [...values].sort((a, b) => a - b)
  const m = mean(sorted)
  const sd = sampleStdDev(sorted)
  const p25 = quantileSorted(sorted, 0.25)
  const p75 = quantileSorted(sorted, 0.75)
  return {
    count: sorted.length,
    mean: m,
    median: quantileSorted(sorted, 0.5),
    stdDev: sd,
    min: sorted[0] as number,
    max: sorted[sorted.length - 1] as number,
    p25,
    p75,
    iqr: p75 - p25,
    cv: m === 0 ? 0 : sd / m,
  }
}
