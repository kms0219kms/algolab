export function MethodologyNote() {
  return (
    <details className="rounded-md border p-3 text-sm">
      <summary className="cursor-pointer font-medium">측정 방법과 한계</summary>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
        <li>
          측정은 전용 Web Worker 안에서 <code>performance.now()</code>로
          수행합니다. 입력 생성·복사, 메시지 전달, 렌더링, 차트 그리기는 측정
          구간에 포함되지 않습니다.
        </li>
        <li>
          시간 측정 실행과 연산 횟수 계측 실행은 분리되어 있습니다. 계측 코드의
          오버헤드가 시간에 섞이지 않습니다.
        </li>
        <li>
          워밍업 실행으로 JIT 최적화를 먼저 유도하고, 반복마다 알고리즘 실행
          순서를 회전시켜 순서 편향을 줄입니다.
        </li>
        <li>
          브라우저는 보안상 타이머 해상도를 낮춥니다(교차 출처 격리가 없으면
          보통 0.1 ms 수준 이상). 짧은 정렬은 여러 번 연속 실행한 배치 시간을
          배치 크기로 나누며, 그래도 짧으면 ‘저신뢰’로 표시합니다.
        </li>
        <li>
          실행 시간은 하드웨어, 브라우저 엔진, 전원 모드, 백그라운드 작업,
          가비지 컬렉션, JIT 상태에 따라 달라집니다. 같은 입력이라도 기기마다
          결과가 다를 수 있습니다.
        </li>
        <li>
          측정 결과는 특정 입력 크기 범위에서의 경향을 보여줄 뿐, 점근적 시간
          복잡도를 증명하지 않습니다.
        </li>
        <li>
          연산 횟수(비교·교환·쓰기)는 같은 입력에 대해 결정적이며 기기와
          무관합니다. 집계 규칙은 ‘소개’ 페이지와
          docs/BENCHMARK_METHODOLOGY.md에 정리되어 있습니다.
        </li>
      </ul>
    </details>
  )
}
