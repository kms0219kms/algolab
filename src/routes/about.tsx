import { createFileRoute } from "@tanstack/react-router"
import { PageHeader } from "@/components/layout/page-header"
import { LIMITS } from "@/lib/benchmark/limits"
import { DATASET_GENERATOR_VERSION } from "@/lib/random/datasets"
import { SHARE_LIMITS } from "@/lib/serialization/fragment"

export const Route = createFileRoute("/about")({
  head: () => ({ meta: [{ title: "소개 · AlgoLab" }] }),
  component: About,
})

function Section({
  id,
  title,
  children,
}: {
  id: string
  title: string
  children: React.ReactNode
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2 id={id} className="text-lg font-semibold">
        {title}
      </h2>
      <div className="flex flex-col gap-2 text-sm leading-relaxed">
        {children}
      </div>
    </section>
  )
}

function About() {
  return (
    <article className="mx-auto flex max-w-3xl flex-col gap-10 px-3 py-6 sm:px-6">
      <PageHeader
        title="AlgoLab 소개"
        description="프로그램드월드(Programmed World) 회장의 개인 컴퓨터 과학 프로젝트입니다. 정렬 알고리즘을 시각화하고, 실제 성능을 측정하고, 실험을 재현 가능하게 공유하는 것을 목표로 합니다."
      />
      <Section id="goals" title="목표">
        <ul className="list-disc space-y-1 pl-5">
          <li>정렬 알고리즘이 어떻게 동작하는지 단계별 시각화로 이해한다.</li>
          <li>동일하고 재현 가능한 입력에서 알고리즘의 성능을 비교한다.</li>
          <li>
            이론적 시간 복잡도와 실제 측정값의 관계를 탐구한다 — 측정이 복잡도를
            ‘증명’하지는 않는다는 점까지 포함해서.
          </li>
          <li>
            백엔드·데이터베이스 없이 실험을 공유하고, 인프라 비용을 0에 가깝게
            유지한다.
          </li>
        </ul>
      </Section>
      <Section id="method" title="측정 방법론">
        <p>
          벤치마크는 전용 <strong>Web Worker</strong>에서 실행되어 화면을 멈추지
          않습니다. 각 입력 크기마다 데이터셋을 한 번 생성한 뒤 모든 알고리즘이
          그 데이터의 <strong>별도 복사본</strong>을 정렬합니다. 측정 순서는
          다음과 같습니다.
        </p>
        <ol className="list-decimal space-y-1 pl-5">
          <li>
            연산 횟수 계측: 계측용 구현(제너레이터)으로 비교·교환·쓰기 횟수를
            셉니다. 이 실행은 시간 측정에 사용하지 않습니다.
          </li>
          <li>
            보정: 1회 실행 시간으로 배치 크기를 정합니다. 짧은 정렬은 약 10 ms가
            되도록 여러 복사본을 연속으로 정렬하고 그 시간을 배치 크기로
            나눕니다.
          </li>
          <li>
            워밍업: JIT 컴파일러가 최적화할 기회를 주기 위해 측정하지 않는
            실행을 먼저 합니다.
          </li>
          <li>
            측정: 반복마다 알고리즘 실행 순서를 회전시키며{" "}
            <code>performance.now()</code>로 정렬 함수 호출만 감쌉니다. 입력
            생성·복사·메시지 전달·렌더링은 포함되지 않습니다.
          </li>
          <li>
            통계: 중앙값, 평균, 표본 표준편차, 사분위수(p25·p75, 선형 보간),
            변동계수를 계산합니다. 배치 시간이 타이머 해상도의 20배(최소 1
            ms)보다 짧으면 ‘저신뢰’로 표시합니다.
          </li>
        </ol>
        <p>
          측정값은 하드웨어, 브라우저 엔진, 전원 설정, 백그라운드 작업, 가비지
          컬렉션, JIT 상태, 브라우저의 타이머 정밀도 제한(보안상 의도적으로
          낮춤)에 영향을 받습니다. 따라서 같은 입력이라도 기기마다 결과가 다를
          수 있으며, 공유된 결과는 새 측정과 따로 표시됩니다.
        </p>
      </Section>
      <Section id="counting" title="연산 집계 규칙">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>비교</strong>: 원소와 원소(또는 저장해 둔 key·pivot 값)를
            비교할 때마다 1. 인덱스 비교는 세지 않습니다.
          </li>
          <li>
            <strong>교환</strong>: 원본 배열의 두 칸을 맞바꾸면 교환 1, 쓰기 2.
          </li>
          <li>
            <strong>쓰기</strong>: 원본 배열에 값을 대입할 때마다 1. 병합 정렬의
            보조 배열 복사는 포함하지 않습니다.
          </li>
          <li>
            계측용 구현과 시간 측정용 구현이 같은 결과와 같은 쓰기 횟수를 내는지
            자동화된 테스트로 확인합니다.
          </li>
        </ul>
      </Section>
      <Section id="repro" title="재현성">
        <p>
          입력은 <strong>Mulberry32</strong> 32비트 의사난수 생성기로 만듭니다.{" "}
          <code>Math.imul</code>과 비트 연산만 사용하므로 모든 표준 JavaScript
          엔진에서 비트 단위로 같은 수열을 생성합니다. 각 데이터셋의 시드는
          (실험 시드, 분포, 크기)를 해시해 파생합니다. 데이터셋 생성기에는
          버전(현재 v{DATASET_GENERATOR_VERSION})이 있어 생성 규칙이 바뀌어도
          기존 공유 링크의 의미가 조용히 바뀌지 않습니다.
        </p>
      </Section>
      <Section id="sharing" title="서버 없는 공유">
        <p>
          실험 설정(과 선택적으로 결과 요약)은 버전이 있는 JSON → UTF-8 → (선택)
          gzip(<code>CompressionStream</code>) → Base64URL 순서로 인코딩되어
          URL의 <code>#e=</code> 뒤에 들어갑니다. URL fragment는 HTTP 요청에
          포함되지 않으므로 서버가 실험 내용을 보지 않으며, 라우터 경로와도
          충돌하지 않습니다.
        </p>
        <p>
          가져온 데이터는 신뢰하지 않습니다. 인코딩 길이(
          {SHARE_LIMITS.maxEncodedChars.toLocaleString()}자), 해제 후 크기(
          {SHARE_LIMITS.maxDecodedBytes / 1024} KB, 스트림을 읽는 도중에 검사),
          알고리즘 수(최대 {LIMITS.maxAlgorithms}), 크기 수(최대{" "}
          {LIMITS.maxSizes}), 반복 횟수(최대 {LIMITS.maxRepetitions}), 예상
          작업량을 제한하고 Zod 스키마로 검증합니다. 코드로 실행하는 일은
          없으며, 가져온 실험은 절대 자동으로 실행되지 않습니다. Base64URL은
          암호화가 아닙니다.
        </p>
      </Section>
      <Section id="arch" title="아키텍처 결정">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>백엔드·DB가 없는 이유</strong>: 모든 계산이 결정적이고
            브라우저에서 가능하며, 공유는 URL에, 기록은 IndexedDB에 담을 수
            있습니다. 운영 비용과 개인정보 위험이 사라집니다.
          </li>
          <li>
            <strong>시각화와 벤치마크 분리</strong>: 애니메이션 지연은 성능과
            무관합니다. 시각화는 ‘논리 단계’로 동기화하고, 실제 시간은 별도
            Worker에서 측정합니다.
          </li>
          <li>
            <strong>Web Worker</strong>: 수 초가 걸리는 정렬도 UI를 막지 않으며,
            취소 시 Worker를 종료하면 실행 중인 동기 코드도 즉시 멈춥니다.
          </li>
          <li>
            <strong>계측 실행과 측정 실행 분리</strong>: 카운터 증가와 이벤트
            생성 비용이 측정 시간을 왜곡하지 않도록 합니다.
          </li>
          <li>
            <strong>상태 관리</strong>: 실험 설정은 기능별 Jotai atom, 재생
            프레임 같은 고빈도 상태는 컨트롤러 객체, 기록은 IndexedDB, 공유는
            URL fragment로 역할을 나눴습니다.
          </li>
        </ul>
      </Section>
      <Section id="stack" title="기술 스택">
        <p className="text-muted-foreground">
          React · TypeScript(strict) · Vite · Bun · TanStack Router · Jotai ·
          Tailwind CSS v4 · shadcn/ui (Base UI) · Recharts · Canvas API · Zod ·
          Web Workers · IndexedDB · Compression Streams · Vitest · Playwright ·
          Cloudflare Workers Static Assets
        </p>
      </Section>
    </article>
  )
}
