import { ImportBanner } from "@/components/experiment/import-banner"
import { SaveToHistoryButton } from "@/components/experiment/save-button"
import { ShareDialog } from "@/components/experiment/share-dialog"
import { PageHeader } from "@/components/layout/page-header"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useFragmentImport } from "@/features/sharing/use-fragment-import"
import { BenchmarkPanel } from "./benchmark-panel"
import { DatasetControls } from "./dataset-controls"
import { VisualizationPanel } from "./visualization-panel"

export type LabTab = "visualize" | "benchmark"

export function LabPage({
  tab,
  onTabChange,
}: {
  tab: LabTab
  onTabChange: (tab: LabTab) => void
}) {
  const { error, dismissError } = useFragmentImport()
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-5 px-3 py-6 sm:px-6">
      <PageHeader
        title="정렬 실험실"
        description="같은 시드로 만든 동일한 입력에서 두 알고리즘의 동작을 비교하고, Web Worker에서 실제 실행 시간을 측정합니다."
        actions={
          <>
            <SaveToHistoryButton />
            <ShareDialog />
          </>
        }
      />
      <ImportBanner error={error} onDismissError={dismissError} />
      <section aria-label="데이터셋 설정">
        <DatasetControls />
      </section>
      <Tabs
        value={tab}
        onValueChange={(v) =>
          onTabChange(v === "benchmark" ? "benchmark" : "visualize")
        }
      >
        <TabsList>
          <TabsTrigger value="visualize" data-testid="tab-visualize">
            시각화
          </TabsTrigger>
          <TabsTrigger value="benchmark" data-testid="tab-benchmark">
            벤치마크
          </TabsTrigger>
        </TabsList>
        <TabsContent value="visualize" className="pt-4">
          <VisualizationPanel />
        </TabsContent>
        <TabsContent value="benchmark" className="pt-4">
          <BenchmarkPanel />
        </TabsContent>
      </Tabs>
    </div>
  )
}
