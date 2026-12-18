import { describe, expect, it } from "vitest"
import { ALGORITHM_LIST } from "@/algorithms/registry"
import { mulberry32 } from "@/lib/random/prng"

/**
 * Displayed pseudocode must follow Cambridge IGCSE Computer Science 0478 (2026–2028)
 * conventions: uppercase keywords, ← assignment, 4-space blocks, THEN/ELSE indented by 2,
 * matching block terminators, and procedures defined before the main program.
 */

const OPENERS = ["IF", "WHILE", "FOR", "REPEAT", "PROCEDURE", "FUNCTION"]
const CLOSERS: Record<string, string> = {
  ENDIF: "IF",
  ENDWHILE: "WHILE",
  NEXT: "FOR",
  UNTIL: "REPEAT",
  ENDPROCEDURE: "PROCEDURE",
  ENDFUNCTION: "FUNCTION",
}

function firstWord(text: string): string {
  return text.split(/[\s(]/, 1)[0] ?? ""
}

/** Returns a list of convention violations (empty when the listing is valid). */
function validate(lines: readonly string[]): string[] {
  const errors: string[] = []
  const stack: { kind: string; indent: number }[] = []
  let mainStarted = false
  lines.forEach((line, index) => {
    const where = `line ${index + 1}: ${line}`
    const indent = line.length - line.trimStart().length
    const text = line.trim()
    const word = firstWord(text)
    if (text === "") errors.push(`${where} — blank line`)
    if (/\s$/.test(line)) errors.push(`${where} — trailing whitespace`)
    if (/[^\x20-\x7e←]/.test(line)) errors.push(`${where} — non-ASCII symbol`)
    const code = text.split("//", 1)[0] ?? ""
    if (code.includes("_")) errors.push(`${where} — identifier with underscore`)
    if (/!=|==|&&|\|\||:=/.test(code))
      errors.push(`${where} — non-IGCSE operator`)
    const top = stack.at(-1)

    if (word === "THEN" || word === "ELSE") {
      if (top?.kind !== "IF") errors.push(`${where} — ${word} outside IF`)
      else if (indent !== top.indent + 2)
        errors.push(`${where} — ${word} must be indented 2 from IF`)
      return
    }
    if (word in CLOSERS) {
      const opener = stack.pop()
      if (opener?.kind !== CLOSERS[word])
        errors.push(`${where} — unmatched ${word}`)
      else if (indent !== opener.indent)
        errors.push(`${where} — ${word} must align with ${opener.kind}`)
      return
    }
    const expected = top ? top.indent + 4 : 0
    if (indent !== expected)
      errors.push(`${where} — expected indent ${expected}, got ${indent}`)
    if (word === "PROCEDURE" || word === "FUNCTION") {
      if (mainStarted) errors.push(`${where} — ${word} after main program`)
    } else if (
      !top &&
      word !== "DECLARE" &&
      word !== "CONSTANT" &&
      !text.startsWith("//")
    ) {
      mainStarted = true
    }
    if (OPENERS.includes(word)) stack.push({ kind: word, indent })
  })
  if (stack.length > 0)
    errors.push(`unclosed blocks: ${stack.map((s) => s.kind).join(", ")}`)
  return errors
}

function randomArray(n: number, seed: number): number[] {
  const rng = mulberry32(seed)
  return Array.from({ length: n }, () => 1 + rng.nextInt(100))
}

describe("pseudocode validator", () => {
  it("rejects common violations", () => {
    expect(validate(["IF x", "THEN", "    y ← 1", "ENDIF"])).not.toEqual([])
    expect(validate(["WHILE TRUE DO", "  x ← 1", "ENDWHILE"])).not.toEqual([])
    expect(validate(["FOR i ← 1 TO 3", "    x ← 1"])).not.toEqual([])
    expect(validate(["x ← 1", "PROCEDURE P()", "ENDPROCEDURE"])).not.toEqual([])
    expect(validate(["IF a ≥ b", "  THEN", "    x ← 1", "ENDIF"])).not.toEqual(
      []
    )
    expect(validate(["IF a", "  THEN", "    x ← 1", "ENDIF"])).toEqual([])
  })
})

describe.each(ALGORITHM_LIST.map((a) => [a.info.name, a] as const))(
  "%s pseudocode",
  (_name, algorithm) => {
    const lines = algorithm.info.pseudocode

    it("follows Cambridge IGCSE 0478 conventions", () => {
      expect(validate(lines)).toEqual([])
    })

    it("declares the one-based Values array", () => {
      expect(lines).toContain("DECLARE Values : ARRAY[1:N] OF INTEGER")
    })

    it("maps every event to a matching statement line", () => {
      for (const input of [[], [1], [2, 1], randomArray(64, 9)]) {
        for (const ev of algorithm.instrumented([...input])) {
          const text = lines[ev.line]?.trim() ?? ""
          expect(text.startsWith("DECLARE"), text).toBe(false)
          switch (ev.type) {
            case "compare":
            case "compareValue":
              expect(text).toMatch(/^(IF|UNTIL) .*Values|^IF Aux/)
              break
            case "swap":
              expect(text).toMatch(/^CALL Swap\(/)
              break
            case "write":
              expect(text).toMatch(/^Values\[.+\] ← /)
              break
            case "complete":
              expect(ev.line).toBe(lines.length - 1)
              break
            default:
              break
          }
        }
      }
    })
  }
)
