import { createFileRoute } from "@tanstack/react-router"
import { LabPage, type LabTab } from "@/features/laboratory/lab-page"

interface LabSearch {
  tab?: LabTab
}

// Hand-written (instead of Zod) so the validator does not pull Zod into the entry chunk.
function validateLabSearch(search: Record<string, unknown>): LabSearch {
  return search.tab === "benchmark" || search.tab === "visualize"
    ? { tab: search.tab }
    : {}
}

export const Route = createFileRoute("/lab")({
  validateSearch: validateLabSearch,
  head: () => ({ meta: [{ title: "실험실 · AlgoLab" }] }),
  component: LabRoute,
})

function LabRoute() {
  const { tab } = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <LabPage
      tab={tab ?? "visualize"}
      // Keep the hash (shared experiment) intact when switching tabs.
      onTabChange={(next) =>
        navigate({
          search: { tab: next === "visualize" ? undefined : next },
          hash: (prev) => prev ?? "",
          replace: true,
        })
      }
    />
  )
}
