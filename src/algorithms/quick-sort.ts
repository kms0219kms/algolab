import type {
  AlgorithmInfo,
  NumericArray,
  SortAlgorithm,
  SortEvent,
} from "./types"

const info: AlgorithmInfo = {
  id: "quick",
  name: "Quick Sort",
  koreanName: "퀵 정렬",
  complexity: {
    best: "O(n log n)",
    average: "O(n log n)",
    worst: "O(n²)",
    space: "O(log n)",
  },
  workloadClass: "linearithmic",
  stable: false,
  inPlace: true,
  summary:
    "피벗을 기준으로 작은 값과 큰 값을 양쪽으로 나누고(분할), 각 부분을 다시 정렬합니다.",
  description: [
    "피벗(pivot) 값을 하나 고른 뒤, 구간을 '피벗 이하'와 '피벗 이상' 두 부분으로 분할하고 각 부분을 같은 방식으로 정렬합니다.",
    "이 구현은 Hoare 분할 방식을 사용합니다. 양 끝에서 출발한 두 포인터가 서로 잘못된 쪽에 있는 원소를 찾아 교환하며 가운데로 모입니다. 피벗과 같은 값도 교환 대상이 되므로 중복 값이 많아도 분할이 한쪽으로 치우치지 않습니다.",
    "피벗은 median-of-three(구간의 처음·가운데·끝 세 값의 중앙값)로 고릅니다. 이미 정렬되었거나 역순인 입력에서 첫 원소를 피벗으로 쓸 때 생기는 O(n²) 퇴화를 피할 수 있습니다.",
    "재귀 대신 명시적 스택을 사용하고, 항상 더 작은 부분을 먼저 처리하도록 큰 부분을 스택 아래에 넣습니다. 따라서 스택 깊이는 O(log n)으로 제한되어 스택 오버플로가 발생하지 않습니다.",
  ],
  pseudocode: [
    "DECLARE N : INTEGER",
    "DECLARE Values : ARRAY[1:N] OF INTEGER",
    "DECLARE Stack : ARRAY[1:128] OF INTEGER",
    "DECLARE Top : INTEGER",
    "PROCEDURE Swap(Index1 : INTEGER, Index2 : INTEGER)",
    "    DECLARE Temp : INTEGER",
    "    Temp ← Values[Index1]",
    "    Values[Index1] ← Values[Index2]",
    "    Values[Index2] ← Temp",
    "ENDPROCEDURE",
    "PROCEDURE Push(Left : INTEGER, Right : INTEGER)",
    "    Stack[Top + 1] ← Left",
    "    Stack[Top + 2] ← Right",
    "    Top ← Top + 2",
    "ENDPROCEDURE",
    "DECLARE Low : INTEGER",
    "DECLARE High : INTEGER",
    "DECLARE Mid : INTEGER",
    "DECLARE Pivot : INTEGER",
    "DECLARE i : INTEGER",
    "DECLARE j : INTEGER",
    "Top ← 0",
    "CALL Push(1, N)",
    "WHILE Top > 0 DO",
    "    High ← Stack[Top]",
    "    Low ← Stack[Top - 1]",
    "    Top ← Top - 2",
    "    IF Low < High",
    "      THEN",
    "        // median-of-three pivot selection",
    "        Mid ← DIV(Low + High, 2)",
    "        IF Values[Mid] < Values[Low]",
    "          THEN",
    "            CALL Swap(Mid, Low)",
    "        ENDIF",
    "        IF Values[High] < Values[Low]",
    "          THEN",
    "            CALL Swap(High, Low)",
    "        ENDIF",
    "        IF Values[High] < Values[Mid]",
    "          THEN",
    "            CALL Swap(High, Mid)",
    "        ENDIF",
    "        Pivot ← Values[Mid]",
    "        // Hoare partition",
    "        i ← Low - 1",
    "        j ← High + 1",
    "        REPEAT",
    "            REPEAT",
    "                i ← i + 1",
    "            UNTIL Values[i] >= Pivot",
    "            REPEAT",
    "                j ← j - 1",
    "            UNTIL Values[j] <= Pivot",
    "            IF i < j",
    "              THEN",
    "                CALL Swap(i, j)",
    "            ENDIF",
    "        UNTIL i >= j",
    "        // push the smaller part last so it is sorted next",
    "        IF j - Low < High - j - 1",
    "          THEN",
    "            CALL Push(j + 1, High)",
    "            CALL Push(Low, j)",
    "          ELSE",
    "            CALL Push(Low, j)",
    "            CALL Push(j + 1, High)",
    "        ENDIF",
    "    ENDIF",
    "ENDWHILE",
  ],
  useCases: [
    "일반적인 메모리 내 정렬 — 평균적으로 캐시 효율이 좋고 상수 계수가 작습니다.",
    "추가 메모리를 거의 쓰지 않아야 할 때(제자리 정렬)",
  ],
  limitations: [
    "median-of-three로도 특수하게 만든 입력(median-of-three killer)에서는 최악 O(n²)이 가능합니다. 실무에서는 introsort처럼 깊이 제한 후 힙 정렬로 전환하기도 합니다.",
    "안정 정렬이 아닙니다.",
  ],
  implementationNotes: [
    "피벗: median-of-three (A[lo], A[mid], A[hi]를 정렬해 두고 A[mid] 값을 피벗으로 사용). 이 정렬 과정의 비교 3회와 교환도 집계에 포함됩니다.",
    "분할: Hoare 방식. 분할 후 피벗이 최종 위치에 있다는 보장은 없으며, 경계 j를 기준으로 [lo, j]와 [j+1, hi]로 나눕니다.",
    "재귀 없음: 명시적 스택 + 작은 부분 우선 처리로 보조 공간 O(log n).",
    "작은 구간에 대한 삽입 정렬 전환(cutoff)은 사용하지 않습니다(교육용으로 순수한 형태 유지).",
  ],
}

export function quickSort(a: NumericArray): void {
  const n = a.length
  if (n < 2) return
  // Smaller-part-first guarantees ≤ log2(n) + 1 pending pairs, so a fixed small stack suffices.
  const stack = new Int32Array(STACK_CAPACITY)
  let sp = 0
  stack[sp++] = 0
  stack[sp++] = n - 1
  while (sp > 0) {
    const hi = stack[--sp]
    const lo = stack[--sp]
    if (lo >= hi) continue
    const mid = (lo + hi) >>> 1
    if (a[mid] < a[lo]) swap(a, mid, lo)
    if (a[hi] < a[lo]) swap(a, hi, lo)
    if (a[hi] < a[mid]) swap(a, hi, mid)
    const pivot = a[mid]
    let i = lo - 1
    let j = hi + 1
    for (;;) {
      do i++
      while (a[i] < pivot)
      do j--
      while (a[j] > pivot)
      if (i >= j) break
      swap(a, i, j)
    }
    sp = pushParts(stack, sp, lo, j, hi)
  }
}

const STACK_CAPACITY = 2 * 64

/** Pushes the larger part first so that the smaller part [lo, j] / [j + 1, hi] is processed next. */
function pushParts(
  stack: Int32Array,
  sp: number,
  lo: number,
  j: number,
  hi: number
): number {
  if (j - lo < hi - j - 1) {
    stack[sp++] = j + 1
    stack[sp++] = hi
    stack[sp++] = lo
    stack[sp++] = j
  } else {
    stack[sp++] = lo
    stack[sp++] = j
    stack[sp++] = j + 1
    stack[sp++] = hi
  }
  return sp
}

function swap(a: NumericArray, i: number, j: number): void {
  const t = a[i]
  a[i] = a[j]
  a[j] = t
}

export function* quickSortInstrumented(
  a: NumericArray
): Generator<SortEvent, void, void> {
  const n = a.length
  if (n >= 2) {
    const stack = new Int32Array(STACK_CAPACITY)
    let sp = 0
    stack[sp++] = 0
    stack[sp++] = n - 1
    while (sp > 0) {
      const hi = stack[--sp]
      const lo = stack[--sp]
      if (lo >= hi) {
        if (lo === hi) yield { type: "sorted", indices: [lo], line: 27 }
        continue
      }
      const mid = (lo + hi) >>> 1
      yield {
        type: "highlight",
        indices: [lo, mid, hi],
        range: [lo, hi + 1],
        label: "median-of-three",
        line: 30,
      }
      yield { type: "compare", i: mid, j: lo, line: 31 }
      if (a[mid] < a[lo]) {
        swap(a, mid, lo)
        yield { type: "swap", i: mid, j: lo, line: 33 }
      }
      yield { type: "compare", i: hi, j: lo, line: 35 }
      if (a[hi] < a[lo]) {
        swap(a, hi, lo)
        yield { type: "swap", i: hi, j: lo, line: 37 }
      }
      yield { type: "compare", i: hi, j: mid, line: 39 }
      if (a[hi] < a[mid]) {
        swap(a, hi, mid)
        yield { type: "swap", i: hi, j: mid, line: 41 }
      }
      const pivot = a[mid]
      yield {
        type: "highlight",
        indices: [mid],
        range: [lo, hi + 1],
        label: `Pivot = ${pivot}`,
        line: 43,
      }
      let i = lo - 1
      let j = hi + 1
      for (;;) {
        for (;;) {
          i++
          yield { type: "compareValue", i, value: pivot, line: 50 }
          if (!(a[i] < pivot)) break
        }
        for (;;) {
          j--
          yield { type: "compareValue", i: j, value: pivot, line: 53 }
          if (!(a[j] > pivot)) break
        }
        if (i >= j) break
        swap(a, i, j)
        yield { type: "swap", i, j, line: 56 }
      }
      yield {
        type: "highlight",
        indices: [j],
        range: [lo, hi + 1],
        label: `분할 경계 j = ${j + 1}`,
        line: 60,
      }
      sp = pushParts(stack, sp, lo, j, hi)
    }
  }
  yield { type: "complete", line: 69 }
}

export const quick: SortAlgorithm = {
  info,
  sort: quickSort,
  instrumented: quickSortInstrumented,
}
