/** Unpadded Base64URL (RFC 4648 §5). Encoding only — this is NOT encryption or authentication. */

const ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
const LOOKUP = new Int16Array(128).fill(-1)
for (let i = 0; i < ALPHABET.length; i++) LOOKUP[ALPHABET.charCodeAt(i)] = i

export function encodeBase64Url(bytes: Uint8Array): string {
  let out = ""
  let i = 0
  for (; i + 2 < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2]
    out +=
      ALPHABET[(n >> 18) & 63] +
      ALPHABET[(n >> 12) & 63] +
      ALPHABET[(n >> 6) & 63] +
      ALPHABET[n & 63]
  }
  const rest = bytes.length - i
  if (rest === 1) {
    const n = bytes[i] << 16
    out += ALPHABET[(n >> 18) & 63] + ALPHABET[(n >> 12) & 63]
  } else if (rest === 2) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8)
    out +=
      ALPHABET[(n >> 18) & 63] +
      ALPHABET[(n >> 12) & 63] +
      ALPHABET[(n >> 6) & 63]
  }
  return out
}

export class Base64UrlError extends Error {}

/** Strict decoder: rejects padding, non-alphabet characters, impossible lengths and non-canonical trailing bits. */
export function decodeBase64Url(text: string): Uint8Array<ArrayBuffer> {
  if (text.length % 4 === 1)
    throw new Base64UrlError("Invalid Base64URL length")
  const values = new Uint8Array(text.length)
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    const v = code < 128 ? LOOKUP[code] : -1
    if (v < 0) throw new Base64UrlError(`Invalid Base64URL character at ${i}`)
    values[i] = v
  }
  const fullGroups = Math.floor(text.length / 4)
  const rest = text.length % 4
  const out = new Uint8Array(fullGroups * 3 + (rest === 0 ? 0 : rest - 1))
  let o = 0
  let i = 0
  for (let g = 0; g < fullGroups; g++, i += 4) {
    const n =
      (values[i] << 18) |
      (values[i + 1] << 12) |
      (values[i + 2] << 6) |
      values[i + 3]
    out[o++] = (n >> 16) & 255
    out[o++] = (n >> 8) & 255
    out[o++] = n & 255
  }
  if (rest === 2) {
    if (values[i + 1] & 15) throw new Base64UrlError("Non-canonical Base64URL")
    out[o] = ((values[i] << 2) | (values[i + 1] >> 4)) & 255
  } else if (rest === 3) {
    if (values[i + 2] & 3) throw new Base64UrlError("Non-canonical Base64URL")
    const n = (values[i] << 12) | (values[i + 1] << 6) | values[i + 2]
    out[o++] = (n >> 10) & 255
    out[o] = (n >> 2) & 255
  }
  return out
}
