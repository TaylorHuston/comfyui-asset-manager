import { createContext, useContext  } from "react"
import type {ReactNode} from "react";

import { cn } from "@/lib/utils"

type AppFrameContextValue = {
  hasOuterChrome: boolean
  mobileRail?: ReactNode
}

const AppFrameContext = createContext<AppFrameContextValue | null>(null)

export function useAppFrame() {
  return useContext(AppFrameContext)
}

export type AppFrameProps = {
  /** Optional full-width top navigation bar above the workspace. */
  topNav?: ReactNode
  /** Optional left app rail beside the workspace on desktop; folds into the mobile drawer. */
  rail?: ReactNode
  className?: string
  children: ReactNode
}

export function AppFrame({
  topNav,
  rail,
  className,
  children,
}: AppFrameProps) {
  const hasTopNav = Boolean(topNav)
  const hasRail = Boolean(rail)

  return (
    <AppFrameContext.Provider
      value={{
        hasOuterChrome: hasTopNav || hasRail,
        mobileRail: rail,
      }}
    >
      <div
        data-slot="app-frame"
        className={cn(
          "flex h-dvh min-h-0 flex-col overflow-hidden bg-background",
          className
        )}
      >
        {(hasTopNav || hasRail) && (
          <a
            href="#workspace-main"
            className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:ring-2 focus:ring-ring"
          >
            Skip to main content
          </a>
        )}
        {hasTopNav && (
          <header className="flex h-14 shrink-0 items-center gap-2 border-b border-sidebar-divider bg-background px-4">
            {topNav}
          </header>
        )}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {hasRail && <div className="hidden shrink-0 md:flex">{rail}</div>}
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</div>
        </div>
      </div>
    </AppFrameContext.Provider>
  )
}
