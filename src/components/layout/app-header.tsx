import { Link } from "@tanstack/react-router"
import { FlaskConicalIcon } from "lucide-react"
import { ThemeToggle } from "./theme-toggle"

const NAV = [
  { to: "/lab", label: "실험실" },
  { to: "/algorithms", label: "알고리즘" },
  { to: "/history", label: "기록" },
  { to: "/about", label: "소개" },
] as const

export function AppHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur-sm supports-backdrop-filter:bg-background/80">
      <div className="mx-auto flex h-12 max-w-7xl items-center gap-2 px-3 sm:gap-4 sm:px-6">
        <Link
          to="/"
          className="flex items-center gap-1.5 font-semibold tracking-tight"
          aria-label="AlgoLab 홈"
        >
          <FlaskConicalIcon className="size-4" aria-hidden />
          <span>AlgoLab</span>
        </Link>
        <nav
          aria-label="주요 메뉴"
          className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto"
        >
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="rounded-md px-2 py-1 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:bg-muted hover:text-foreground data-[status=active]:bg-muted data-[status=active]:font-medium data-[status=active]:text-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <ThemeToggle />
      </div>
    </header>
  )
}
