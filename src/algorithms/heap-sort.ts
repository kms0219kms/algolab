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
    "DECLARE N : INTEGER",
    "DECLARE Values : ARRAY[1:N] OF INTEGER",
    "PROCEDURE Swap(Index1 : INTEGER, Index2 : INTEGER)",
    "    DECLARE Temp : INTEGER",
    "    Temp ← Values[Index1]",
    "    Values[Index1] ← Values[Index2]",
    "    Values[Index2] ← Temp",
    "ENDPROCEDURE",
    "PROCEDURE SiftDown(Start : INTEGER, Size : INTEGER)",
    "    DECLARE Root : INTEGER",
    "    DECLARE Child : INTEGER",
    "    DECLARE Done : BOOLEAN",
    "    Root ← Start",
    "    Done ← FALSE",
    "    WHILE NOT Done DO",
    "        Child ← 2 * Root",
    "        IF Child > Size",
    "          THEN",
    "            Done ← TRUE",
    "          ELSE",
    "            IF Child < Size",
    "              THEN",
    "                IF Values[Child] < Values[Child + 1]",
    "                  THEN",
    "                    Child ← Child + 1",
    "                ENDIF",
    "            ENDIF",
    "            IF Values[Root] >= Values[Child]",
    "              THEN",
    "                Done ← TRUE",
    "              ELSE",
    "                CALL Swap(Root, Child)",
    "                Root ← Child",
    "            ENDIF",
    "        ENDIF",
    "    ENDWHILE",
    "ENDPROCEDURE",
    "DECLARE i : INTEGER",
    "DECLARE Last : INTEGER",
    "// build a max-heap",
    "FOR i ← DIV(N, 2) TO 1 STEP -1",
    "    CALL SiftDown(i, N)",
    "NEXT i",
    "FOR Last ← N TO 2 STEP -1",
    "    CALL Swap(1, Last)",
    "    // Values[Last] is now in its final position",
    "    CALL SiftDown(1, Last - 1)",
    "NEXT Last",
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
      line: 41,
    }
    yield* siftDownInstrumented(a, i, n)
  }
  for (let end = n - 1; end > 0; end--) {
    const t = a[0]
    a[0] = a[end]
    a[end] = t
    yield { type: "swap", i: 0, j: end, line: 44 }
    yield { type: "sorted", indices: [end], line: 45 }
    yield* siftDownInstrumented(a, 0, end)
  }
  yield { type: "complete", line: 47 }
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
      yield { type: "compare", i: child, j: child + 1, line: 22 }
      if (a[child] < a[child + 1]) child++
    }
    yield { type: "compare", i: root, j: child, line: 27 }
    if (a[root] >= a[child]) return
    const t = a[root]
    a[root] = a[child]
    a[child] = t
    yield { type: "swap", i: root, j: child, line: 31 }
    root = child
  }
}

export const heap: SortAlgorithm = {
  info,
  sort: heapSort,
  instrumented: heapSortInstrumented,
}
