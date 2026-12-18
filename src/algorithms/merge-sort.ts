import type {
  AlgorithmInfo,
  NumericArray,
  SortAlgorithm,
  SortEvent,
} from "./types"

const info: AlgorithmInfo = {
  id: "merge",
  name: "Merge Sort",
  koreanName: "병합 정렬",
  complexity: {
    best: "O(n log n)",
    average: "O(n log n)",
    worst: "O(n log n)",
    space: "O(n)",
  },
  workloadClass: "linearithmic",
  stable: true,
  inPlace: false,
  summary: "배열을 반으로 나눠 각각 정렬한 뒤, 두 정렬된 구간을 병합합니다.",
  description: [
    "분할 정복(divide and conquer)의 대표 예입니다. 구간 길이가 1 이하가 될 때까지 반으로 나누고, 돌아오면서 정렬된 두 구간을 하나로 병합합니다.",
    "병합 단계에서는 두 구간의 맨 앞 원소를 비교해 더 작은 값을 차례로 결과에 씁니다. 같은 값이면 왼쪽 구간의 원소를 먼저 가져오므로 안정 정렬입니다.",
    "재귀 깊이는 ⌈log₂ n⌉이고, 입력 형태와 관계없이 O(n log n) 시간을 보장합니다. 대신 길이 n의 보조 배열이 필요합니다.",
  ],
  pseudocode: [
    "DECLARE N : INTEGER",
    "DECLARE Values : ARRAY[1:N] OF INTEGER",
    "DECLARE Aux : ARRAY[1:N] OF INTEGER",
    "PROCEDURE MergeSort(Low : INTEGER, High : INTEGER)",
    "    DECLARE Mid : INTEGER",
    "    DECLARE i : INTEGER",
    "    DECLARE j : INTEGER",
    "    DECLARE k : INTEGER",
    "    IF Low < High",
    "      THEN",
    "        // left half gets DIV(High - Low + 1, 2) items",
    "        Mid ← DIV(Low + High - 1, 2)",
    "        CALL MergeSort(Low, Mid)",
    "        CALL MergeSort(Mid + 1, High)",
    "        FOR k ← Low TO High",
    "            Aux[k] ← Values[k]",
    "        NEXT k",
    "        i ← Low",
    "        j ← Mid + 1",
    "        k ← Low",
    "        WHILE i <= Mid AND j <= High DO",
    "            IF Aux[j] < Aux[i]",
    "              THEN",
    "                Values[k] ← Aux[j]",
    "                j ← j + 1",
    "              ELSE",
    "                Values[k] ← Aux[i]",
    "                i ← i + 1",
    "            ENDIF",
    "            k ← k + 1",
    "        ENDWHILE",
    "        WHILE i <= Mid DO",
    "            Values[k] ← Aux[i]",
    "            i ← i + 1",
    "            k ← k + 1",
    "        ENDWHILE",
    "        // the rest of the right half is already in place",
    "    ENDIF",
    "ENDPROCEDURE",
    "CALL MergeSort(1, N)",
  ],
  useCases: [
    "최악의 경우에도 O(n log n)을 보장해야 할 때",
    "안정 정렬이 필요할 때 (예: 여러 키로 차례로 정렬)",
    "연결 리스트 정렬, 메모리에 다 올라가지 않는 외부 정렬(external sort)",
  ],
  limitations: [
    "O(n) 보조 메모리가 필요합니다.",
    "작은 배열에서는 재귀 호출과 복사 비용 때문에 삽입 정렬보다 느릴 수 있습니다.",
  ],
  implementationNotes: [
    "하향식(top-down) 재귀 구현이며 보조 배열은 한 번만 할당합니다.",
    "보조 배열(aux)로의 복사는 '배열 쓰기'에 포함하지 않습니다. 원본 배열 A로의 쓰기만 집계합니다.",
    "왼쪽 구간이 먼저 소진되면 오른쪽 나머지는 이미 제자리에 있으므로 복사를 생략합니다.",
    "시각화에서 비교 표시는 병합 전 두 원소가 있던 원래 위치(i, j)를 가리킵니다.",
  ],
}

export function mergeSort(a: NumericArray): void {
  const n = a.length
  if (n < 2) return
  const aux = new Float64Array(n)
  sortRange(a, aux, 0, n)
}

function sortRange(
  a: NumericArray,
  aux: Float64Array,
  lo: number,
  hi: number
): void {
  if (hi - lo <= 1) return
  const mid = (lo + hi) >>> 1
  sortRange(a, aux, lo, mid)
  sortRange(a, aux, mid, hi)
  for (let x = lo; x < hi; x++) aux[x] = a[x]
  let i = lo
  let j = mid
  let k = lo
  while (i < mid && j < hi) {
    if (aux[j] < aux[i]) {
      a[k] = aux[j]
      j++
    } else {
      a[k] = aux[i]
      i++
    }
    k++
  }
  while (i < mid) {
    a[k] = aux[i]
    i++
    k++
  }
}

export function* mergeSortInstrumented(
  a: NumericArray
): Generator<SortEvent, void, void> {
  const n = a.length
  if (n >= 2) {
    const aux = new Float64Array(n)
    yield* sortRangeInstrumented(a, aux, 0, n)
  }
  yield { type: "complete", line: 39 }
}

function* sortRangeInstrumented(
  a: NumericArray,
  aux: Float64Array,
  lo: number,
  hi: number
): Generator<SortEvent, void, void> {
  if (hi - lo <= 1) return
  const mid = (lo + hi) >>> 1
  yield {
    type: "highlight",
    indices: [mid],
    range: [lo, hi],
    label: `분할 [${lo + 1}..${hi}]`,
    line: 11,
  }
  yield* sortRangeInstrumented(a, aux, lo, mid)
  yield* sortRangeInstrumented(a, aux, mid, hi)
  for (let x = lo; x < hi; x++) aux[x] = a[x]
  yield {
    type: "highlight",
    indices: [],
    range: [lo, hi],
    label: `병합 [${lo + 1}..${hi}]`,
    line: 14,
  }
  let i = lo
  let j = mid
  let k = lo
  while (i < mid && j < hi) {
    yield { type: "compare", i, j, line: 21 }
    if (aux[j] < aux[i]) {
      a[k] = aux[j]
      yield { type: "write", i: k, value: aux[j], line: 23 }
      j++
    } else {
      a[k] = aux[i]
      yield { type: "write", i: k, value: aux[i], line: 26 }
      i++
    }
    k++
  }
  while (i < mid) {
    a[k] = aux[i]
    yield { type: "write", i: k, value: aux[i], line: 32 }
    i++
    k++
  }
}

export const merge: SortAlgorithm = {
  info,
  sort: mergeSort,
  instrumented: mergeSortInstrumented,
}
