import type {
  AlgorithmInfo,
  NumericArray,
  SortAlgorithm,
  SortEvent,
} from "./types"

const info: AlgorithmInfo = {
  id: "heap",
  name: "Heap Sort",
  koreanName: "힙 정렬",
  complexity: {
    best: "O(n log n)",
    average: "O(n log n)",
    worst: "O(n log n)",
    space: "O(1)",
  },
  workloadClass: "linearithmic",
  stable: false,
  inPlace: true,
  summary:
    "배열을 최대 힙으로 만든 뒤, 가장 큰 값을 하나씩 꺼내 뒤에서부터 채웁니다.",
  description: [
    "배열을 완전 이진 트리로 해석합니다(인덱스 i의 자식은 2i + 1, 2i + 2). 먼저 아래쪽 내부 노드부터 sift-down을 수행해 최대 힙을 만듭니다(heapify, O(n)).",
    "그다음 루트(최댓값)를 구간의 마지막 원소와 교환해 최종 위치를 확정하고, 힙 크기를 1 줄인 뒤 루트에서 다시 sift-down합니다. 이를 n − 1번 반복합니다.",
    "최악의 경우에도 O(n log n)이며 추가 메모리가 O(1)입니다. 다만 메모리 접근이 흩어져 있어 캐시 효율이 낮고, 실제 측정에서는 퀵 정렬보다 느린 경우가 많습니다.",
  ],
  pseudocode: [
    "procedure heapSort(A)",
    "  for i ← ⌊n / 2⌋ − 1 down to 0: siftDown(A, i, n)   ▷ heapify",
    "  for end ← n − 1 down to 1",
    "    swap A[0], A[end]; A[end] is final",
    "    siftDown(A, 0, end)",
    "procedure siftDown(A, root, size)",
    "  loop: child ← 2·root + 1; if child ≥ size: return",
    "    if child + 1 < size and A[child] < A[child + 1]: child ← child + 1",
    "    if A[root] ≥ A[child]: return",
    "    swap A[root], A[child]; root ← child",
  ],
  useCases: [
    "최악의 경우 시간과 O(1) 메모리를 모두 보장해야 할 때",
    "introsort에서 퀵 정렬이 퇴화할 때의 대안",
    "우선순위 큐(힙) 자료구조 이해",
  ],
  limitations: [
    "안정 정렬이 아닙니다.",
    "캐시 지역성이 낮아 상수 계수가 큽니다.",
  ],
  implementationNotes: [
    "sift-down은 반복문으로 구현되어 재귀를 사용하지 않습니다.",
  ],
}

export function heapSort(a: NumericArray): void {
  const n = a.length
  for (let i = (n >>> 1) - 1; i >= 0; i--) siftDown(a, i, n)
  for (let end = n - 1; end > 0; end--) {
    const t = a[0]
    a[0] = a[end]
    a[end] = t
    siftDown(a, 0, end)
  }
}

function siftDown(a: NumericArray, start: number, size: number): void {
  let root = start
  for (;;) {
    let child = 2 * root + 1
    if (child >= size) return
    if (child + 1 < size && a[child] < a[child + 1]) child++
    if (a[root] >= a[child]) return
    const t = a[root]
    a[root] = a[child]
    a[child] = t
    root = child
  }
}

export function* heapSortInstrumented(
  a: NumericArray
): Generator<SortEvent, void, void> {
  const n = a.length
  for (let i = (n >>> 1) - 1; i >= 0; i--) {
    yield {
      type: "highlight",
      indices: [i],
      range: [0, n],
      label: "heapify",
      line: 1,
    }
    yield* siftDownInstrumented(a, i, n)
  }
  for (let end = n - 1; end > 0; end--) {
    const t = a[0]
    a[0] = a[end]
    a[end] = t
    yield { type: "swap", i: 0, j: end, line: 3 }
    yield { type: "sorted", indices: [end], line: 3 }
    yield* siftDownInstrumented(a, 0, end)
  }
  yield { type: "complete", line: 2 }
}

function* siftDownInstrumented(
  a: NumericArray,
  start: number,
  size: number
): Generator<SortEvent, void, void> {
  let root = start
  for (;;) {
    let child = 2 * root + 1
    if (child >= size) return
    if (child + 1 < size) {
      yield { type: "compare", i: child, j: child + 1, line: 7 }
      if (a[child] < a[child + 1]) child++
    }
    yield { type: "compare", i: root, j: child, line: 8 }
    if (a[root] >= a[child]) return
    const t = a[root]
    a[root] = a[child]
    a[child] = t
    yield { type: "swap", i: root, j: child, line: 9 }
    root = child
  }
}

export const heap: SortAlgorithm = {
  info,
  sort: heapSort,
  instrumented: heapSortInstrumented,
}
