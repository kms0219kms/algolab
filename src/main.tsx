import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { RouterProvider, createRouter } from "@tanstack/react-router"
import { Provider as JotaiProvider } from "jotai"

import "./index.css"
import { routeTree } from "./routeTree.gen"
import { NotFound } from "@/components/layout/not-found"

const router = createRouter({
  routeTree,
  defaultPendingComponent: () => (
    <div className="page-loading" role="status">
      페이지를 불러오는 중…
    </div>
  ),
  defaultPendingMs: 180,
  defaultPendingMinMs: 0,
  defaultPreload: "intent",
  scrollRestoration: true,
  defaultNotFoundComponent: NotFound,
})

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}

const rootElement = document.getElementById("root")
if (!rootElement) throw new Error("Root element #root not found")

createRoot(rootElement).render(
  <StrictMode>
    <JotaiProvider>
      <RouterProvider router={router} />
    </JotaiProvider>
  </StrictMode>
)
