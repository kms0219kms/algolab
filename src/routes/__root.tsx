import { Outlet, createRootRoute, HeadContent } from "@tanstack/react-router"
import { AppHeader } from "@/components/layout/app-header"
import { ThemeSync } from "@/components/layout/theme-sync"
import { NotFound } from "@/components/layout/not-found"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"

export const Route = createRootRoute({
  component: RootLayout,
  notFoundComponent: NotFound,
})

function RootLayout() {
  return (
    <TooltipProvider>
      <HeadContent />
      <ThemeSync />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:shadow"
      >
        본문으로 건너뛰기
      </a>
      <div className="flex min-h-svh flex-col">
        <AppHeader />
        <main id="main" className="flex-1">
          <Outlet />
        </main>
        <footer className="border-t">
          <div className="mx-auto flex max-w-7xl flex-col gap-1 px-3 py-4 text-xs text-muted-foreground sm:flex-row sm:justify-between sm:px-6">
            <span>
              AlgoLab — 프로그램드월드(Programmed World) 개인 프로젝트
            </span>
            <span>
              모든 계산은 브라우저에서 실행되며 서버로 전송되지 않습니다.
            </span>
          </div>
        </footer>
      </div>
      <Toaster position="bottom-right" />
    </TooltipProvider>
  )
}
