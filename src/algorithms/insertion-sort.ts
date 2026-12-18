import type {
  AlgorithmInfo,
  NumericArray,
  SortAlgorithm,
  SortEvent,
} from "./types"

const info: AlgorithmInfo = {
  id: "insertion",
  name: "Insertion Sort",
  koreanName: "삽입 정렬",
  complexity: { best: "O(n)", average: "O(n²)", worst: "O(n²)", space: "O(1)" },
  workloadClass: "quadratic",
  stable: true,
  inPlace: true,
  summary: "정렬된 앞부분에 다음 원소를 알맞은 위치로 끼워 넣습니다.",
  description: [
    "왼쪽 구간 A[0..i)는 항상 정렬된 상태를 유지합니다. A[i]를 key로 꺼내 두고, key보다 큰 원소를 한 칸씩 오른쪽으로 밀어낸 뒤 빈 자리에 key를 넣습니다.",
    "교환 대신 '밀어내기(shift)'를 사용하므로 원소 이동 1회가 배열 쓰기 1회입니다.",
    "이미 정렬된 입력에서는 각 원소마다 비교 1회로 끝나 O(n)이며, 거의 정렬된 입력에서 매우 빠릅니다. 이 성질 때문에 Timsort, introsort 같은 하이브리드 정렬이 작은 구간에 삽입 정렬을 사용합니다.",
  ],
  pseudocode: [
    "DECLARE N : INTEGER",
    "DECLARE Values : ARRAY[1:N] OF INTEGER",
    "DECLARE i : INTEGER",
    "DECLARE j : INTEGER",
    "DECLARE Key : INTEGER",
    "DECLARE Done : BOOLEAN",
    "FOR i ← 2 TO N",
    "    Key ← Values[i]",
    "    j ← i - 1",
    "    Done ← FALSE",
    "    WHILE j >= 1 AND NOT Done DO",
    "        IF Values[j] > Key",
    "          THEN",
    "            Values[j + 1] ← Values[j]   // shift right",
    "            j ← j - 1",
    "          ELSE",
    "            Done ← TRUE",
    "        ENDIF",
    "    ENDWHILE",
    "    IF j + 1 <> i",
    "      THEN",
    "        Values[j + 1] ← Key",
    "    ENDIF",
    "NEXT i",
  ],
  useCases: [
    "작은 배열(수십 개 이하) 또는 거의 정렬된 데이터",
    "하이브리드 정렬 알고리즘의 작은 구간 처리",
    "데이터가 하나씩 도착하는 온라인 정렬",
  ],
  limitations: ["무작위·역순 입력에서 O(n²) 비교와 이동이 발생합니다."],
  implementationNotes: [
    "key와의 비교(A[j] > key)는 비교 1회로 셉니다.",
    "key가 제자리(j + 1 = i)이면 쓰기를 생략합니다.",
  ],
}

export function insertionSort(a: NumericArray): void {
  const n = a.length
  for (let i = 1; i < n; i++) {
    const key = a[i]
    let j = i - 1
    while (j >= 0 && a[j] > key) {
      a[j + 1] = a[j]
      j--
    }
    if (j + 1 !== i) a[j + 1] = key
  }
}

export function* insertionSortInstrumented(
  a: NumericArray
): Generator<SortEvent, void, void> {
  const n = a.length
  for (let i = 1; i < n; i++) {
    const key = a[i]
    yield {
      type: "highlight",
      indices: [i],
      range: [0, i + 1],
      label: `Key = ${key}`,
      line: 7,
    }
    let j = i - 1
    for (;;) {
      if (j < 0) break
      yield { type: "compareValue", i: j, value: key, line: 11 }
      if (!(a[j] > key)) break
      a[j + 1] = a[j]
      yield { type: "write", i: j + 1, value: a[j], line: 13 }
      j--
    }
    if (j + 1 !== i) {
      a[j + 1] = key
      yield { type: "write", i: j + 1, value: key, line: 21 }
    }
  }
  yield { type: "complete", line: 23 }
}

export const insertion: SortAlgorithm = {
  info,
  sort: insertionSort,
  instrumented: insertionSortInstrumented,
}
