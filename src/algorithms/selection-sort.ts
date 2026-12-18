import type {
  AlgorithmInfo,
  NumericArray,
  SortAlgorithm,
  SortEvent,
} from "./types"

const info: AlgorithmInfo = {
  id: "selection",
  name: "Selection Sort",
  koreanName: "선택 정렬",
  complexity: {
    best: "O(n²)",
    average: "O(n²)",
    worst: "O(n²)",
    space: "O(1)",
  },
  workloadClass: "quadratic",
  stable: false,
  inPlace: true,
  summary: "남은 구간에서 최솟값을 찾아 앞쪽 자리와 교환합니다.",
  description: [
    "i번째 자리에 들어갈 값을 정하기 위해 i부터 끝까지 훑어 최솟값의 위치를 찾고, 그 값을 i번째 원소와 교환합니다.",
    "입력의 형태와 관계없이 비교 횟수는 항상 n(n − 1)/2로 일정합니다. 반면 교환은 많아야 n − 1번이라 쓰기 비용이 큰 환경에서는 장점이 있습니다.",
    "멀리 떨어진 원소끼리 교환하므로 같은 값의 상대 순서가 바뀔 수 있어 안정 정렬이 아닙니다.",
  ],
  pseudocode: [
    "procedure selectionSort(A)",
    "  for i ← 0 to n − 2",
    "    min ← i",
    "    for j ← i + 1 to n − 1",
    "      if A[j] < A[min]",
    "        min ← j",
    "    if min ≠ i: swap A[i], A[min]",
    "    A[i] is in its final position",
    "  done",
  ],
  useCases: [
    "쓰기(교환) 횟수를 최소화해야 하는 경우 — 교환은 최대 n − 1회",
    "알고리즘 교육에서 '선택' 불변식을 설명할 때",
  ],
  limitations: [
    "이미 정렬된 입력에서도 O(n²) 비교를 수행합니다(적응적이지 않음).",
    "안정 정렬이 아닙니다.",
  ],
  implementationNotes: [
    "min = i인 경우 교환을 생략하므로 교환 횟수는 입력에 따라 0 ~ n − 1회입니다.",
  ],
}

export function selectionSort(a: NumericArray): void {
  const n = a.length
  for (let i = 0; i < n - 1; i++) {
    let min = i
    for (let j = i + 1; j < n; j++) {
      if (a[j] < a[min]) min = j
    }
    if (min !== i) {
      const t = a[i]
      a[i] = a[min]
      a[min] = t
    }
  }
}

export function* selectionSortInstrumented(
  a: NumericArray
): Generator<SortEvent, void, void> {
  const n = a.length
  for (let i = 0; i < n - 1; i++) {
    let min = i
    yield {
      type: "highlight",
      indices: [min],
      range: [i, n],
      label: "최솟값 후보",
      line: 2,
    }
    for (let j = i + 1; j < n; j++) {
      yield { type: "compare", i: j, j: min, line: 4 }
      if (a[j] < a[min]) {
        min = j
        yield {
          type: "highlight",
          indices: [min],
          range: [i, n],
          label: "최솟값 후보",
          line: 5,
        }
      }
    }
    if (min !== i) {
      const t = a[i]
      a[i] = a[min]
      a[min] = t
      yield { type: "swap", i, j: min, line: 6 }
    }
    yield { type: "sorted", indices: [i], line: 7 }
  }
  yield { type: "complete", line: 8 }
}

export const selection: SortAlgorithm = {
  info,
  sort: selectionSort,
  instrumented: selectionSortInstrumented,
}
