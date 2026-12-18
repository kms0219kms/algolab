import type {
  AlgorithmInfo,
  NumericArray,
  SortAlgorithm,
  SortEvent,
} from "./types"

const info: AlgorithmInfo = {
  id: "bubble",
  name: "Bubble Sort",
  koreanName: "버블 정렬",
  complexity: { best: "O(n)", average: "O(n²)", worst: "O(n²)", space: "O(1)" },
  workloadClass: "quadratic",
  stable: true,
  inPlace: true,
  summary: "인접한 두 원소를 비교해 큰 값을 뒤로 밀어내는 과정을 반복합니다.",
  description: [
    "배열을 앞에서부터 훑으며 인접한 두 원소의 순서가 뒤바뀌어 있으면 교환합니다. 한 번의 패스가 끝나면 가장 큰 값이 맨 뒤로 '떠오르며' 최종 위치가 확정됩니다.",
    "이 구현은 한 패스 동안 교환이 한 번도 없으면 즉시 종료합니다(조기 종료). 그래서 이미 정렬된 입력에서는 n − 1번의 비교만으로 끝나는 O(n) 최선 시간을 가집니다.",
    "같은 값은 교환하지 않으므로(엄격한 > 비교) 안정 정렬입니다.",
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
    "DECLARE Last : INTEGER",
    "DECLARE i : INTEGER",
    "DECLARE Swapped : BOOLEAN",
    "Last ← N",
    "Swapped ← TRUE",
    "// stop early once a pass makes no swaps",
    "WHILE Last >= 2 AND Swapped DO",
    "    Swapped ← FALSE",
    "    FOR i ← 1 TO Last - 1",
    "        IF Values[i] > Values[i + 1]",
    "          THEN",
    "            CALL Swap(i, i + 1)",
    "            Swapped ← TRUE",
    "        ENDIF",
    "    NEXT i",
    "    // Values[Last] is now in its final position",
    "    Last ← Last - 1",
    "ENDWHILE",
  ],
  useCases: [
    "정렬 알고리즘의 기본 개념(비교, 교환, 불변식)을 설명하는 교육용 예제",
    "거의 정렬된 아주 작은 배열에서 정렬 여부 확인을 겸할 때",
  ],
  limitations: [
    "평균·최악 O(n²)이며 교환 횟수가 많아 실제 성능이 삽입 정렬보다도 대체로 나쁩니다.",
    "실무 라이브러리에서는 거의 사용되지 않습니다.",
  ],
  implementationNotes: [
    "조기 종료 최적화를 포함합니다.",
    "비교는 A[i] > A[i+1] 한 번당 1회로 셉니다. 교환 1회는 배열 쓰기 2회로 집계됩니다.",
  ],
}

export function bubbleSort(a: NumericArray): void {
  const n = a.length
  for (let end = n - 1; end > 0; end--) {
    let swapped = false
    for (let i = 0; i < end; i++) {
      if (a[i] > a[i + 1]) {
        const t = a[i]
        a[i] = a[i + 1]
        a[i + 1] = t
        swapped = true
      }
    }
    if (!swapped) break
  }
}

export function* bubbleSortInstrumented(
  a: NumericArray
): Generator<SortEvent, void, void> {
  const n = a.length
  for (let end = n - 1; end > 0; end--) {
    let swapped = false
    yield {
      type: "highlight",
      indices: [],
      range: [0, end + 1],
      label: `패스: 1..${end + 1}`,
      line: 16,
    }
    for (let i = 0; i < end; i++) {
      yield { type: "compare", i, j: i + 1, line: 17 }
      if (a[i] > a[i + 1]) {
        const t = a[i]
        a[i] = a[i + 1]
        a[i + 1] = t
        swapped = true
        yield { type: "swap", i, j: i + 1, line: 19 }
      }
    }
    yield { type: "sorted", indices: [end], line: 23 }
    if (!swapped) {
      yield { type: "sorted", indices: range(0, end), line: 14 }
      break
    }
  }
  yield { type: "complete", line: 25 }
}

function range(from: number, to: number): number[] {
  const out: number[] = []
  for (let i = from; i < to; i++) out.push(i)
  return out
}

export const bubble: SortAlgorithm = {
  info,
  sort: bubbleSort,
  instrumented: bubbleSortInstrumented,
}
