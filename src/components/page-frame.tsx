import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

const widthClasses = {
  narrow: "max-w-3xl",
  default: "max-w-5xl",
  wide: "max-w-7xl",
  full: "max-w-none",
} as const

export function PageFrame({
  title,
  description,
  breadcrumbs,
  actions,
  width = "default",
  className,
  children,
}: {
  title: string
  description?: string
  breadcrumbs?: ReactNode
  actions?: ReactNode
  width?: keyof typeof widthClasses
  className?: string
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        "mx-auto grid w-full min-w-0 gap-[var(--uif-section-gap,1.5rem)] px-[var(--uif-content-gutter,1.25rem)] py-[var(--uif-page-inset,2.5rem)]",
        widthClasses[width],
        className
      )}
    >
      <header className="grid gap-3">
        {breadcrumbs}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-3xl font-semibold tracking-tight text-balance">
              {title}
            </h1>
            {description && (
              <p className="mt-2 max-w-prose text-sm text-muted-foreground">
                {description}
              </p>
            )}
          </div>
          {actions && (
            <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>
          )}
        </div>
      </header>
      {children}
    </div>
  )
}
