/**
 * Deterministic 32-bit pseudorandom number generation.
 *
 * Generator: Mulberry32 (Tommy Ettinger, public domain).
 *   state = (state + 0x6D2B79F5) mod 2^32
 *   z = state
 *   z = imul(z ^ (z >>> 15), z | 1)
 *   z ^= z + imul(z ^ (z >>> 7), z | 61)
 *   out = (z ^ (z >>> 14)) >>> 0           // uint32
 *
 * Only 32-bit integer operations (`Math.imul`, shifts, xor) are used, so the sequence is
 * bit-identical across all spec-compliant JavaScript engines.
 */

export const UINT32_MAX = 0xffffffff

export interface Prng {
  /** Next uniformly distributed uint32 in [0, 2^32). */
  nextUint32(): number
  /** Next float in [0, 1) with 32 bits of precision. */
  nextFloat(): number
  /** Uniform integer in [0, bound) without modulo bias (bound in [1, 2^32]). */
  nextInt(bound: number): number
}

export function isValidSeed(seed: number): boolean {
  return Number.isInteger(seed) && seed >= 0 && seed <= UINT32_MAX
}

export function mulberry32(seed: number): Prng {
  if (!isValidSeed(seed)) {
    throw new RangeError(`Seed must be a uint32 integer, received ${seed}`)
  }
  let state = seed >>> 0

  const nextUint32 = (): number => {
    state = (state + 0x6d2b79f5) >>> 0
    let z = state
    z = Math.imul(z ^ (z >>> 15), z | 1)
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61)
    return (z ^ (z >>> 14)) >>> 0
  }

  const nextInt = (bound: number): number => {
    if (!Number.isInteger(bound) || bound < 1 || bound > 2 ** 32) {
      throw new RangeError(`Invalid bound ${bound}`)
    }
    // Rejection sampling: discard the top partial bucket to avoid modulo bias.
    const limit = 2 ** 32 - (2 ** 32 % bound)
    for (;;) {
      const value = nextUint32()
      if (value < limit) return value % bound
    }
  }

  return {
    nextUint32,
    nextFloat: () => nextUint32() / 2 ** 32,
    nextInt,
  }
}

/**
 * Deterministically mixes a list of uint32 values into one uint32 seed
 * (MurmurHash3 fmix32 finalizer over a simple multiplicative combine).
 * Used to derive per-dataset seeds from the experiment seed.
 */
export function deriveSeed(...parts: readonly number[]): number {
  let h = 0x9e3779b9
  for (const part of parts) {
    h = Math.imul(h ^ (part >>> 0), 0x85ebca6b) >>> 0
    h = ((h << 13) | (h >>> 19)) >>> 0
    h = (Math.imul(h, 5) + 0xe6546b64) >>> 0
  }
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16
  return h >>> 0
}

/** Non-reproducible seed for the "randomize" button (crypto, not Math.random). */
export function randomSeed(): number {
  const buffer = new Uint32Array(1)
  crypto.getRandomValues(buffer)
  return buffer[0] ?? 0
}
