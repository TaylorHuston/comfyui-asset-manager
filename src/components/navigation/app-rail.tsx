import type { ReactNode } from "react"
import type { LucideIcon } from "lucide-react"

import type { Destination } from "@/components/navigation/destination-menu"
import { BrandEmblem } from "@/components/navigation/brand-mark"
import { buttonVariants } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

export function AppRail({
  destinations,
  label,
  mark,
  className,
}: {
  destinations: readonly (Destination & { icon: LucideIcon })[]
  label: string
  mark?: ReactNode
  className?: string
}) {
  return (
    <nav
      data-slot="app-rail"
      aria-label={label}
      className={cn(
        "flex w-12 shrink-0 flex-col items-center overflow-y-auto overscroll-contain border-r border-sidebar-divider bg-sidebar px-2 py-3 text-sidebar-foreground",
        className
      )}
    >
      {mark && <BrandEmblem mark={mark} className="mb-4" />}
      <ul className="flex flex-col items-center gap-1">
        {destinations.map(
          ({ href, label: itemLabel, icon: Icon, current, link }) => (
            <li key={href}>
              <Tooltip>
                <TooltipTrigger
                  render={link ?? <a href={href} />}
                  aria-current={current}
                  aria-label={itemLabel}
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "icon" }),
                    "size-8 text-muted-foreground hover:bg-muted hover:text-sidebar-foreground",
                    current &&
                      "bg-background text-foreground shadow-xs ring-1 ring-border hover:bg-background hover:text-foreground dark:bg-sidebar-accent dark:text-sidebar-accent-foreground dark:shadow-none dark:ring-0 dark:hover:bg-sidebar-accent dark:hover:text-sidebar-accent-foreground in-data-[sidebar-style=accent]:bg-sidebar-accent in-data-[sidebar-style=accent]:text-sidebar-accent-foreground in-data-[sidebar-style=accent]:ring-0 in-data-[sidebar-style=accent]:hover:bg-sidebar-accent in-data-[sidebar-style=accent]:hover:text-sidebar-accent-foreground"
                  )}
                >
                  <Icon aria-hidden="true" className="size-4" />
                </TooltipTrigger>
                <TooltipContent side="right">{itemLabel}</TooltipContent>
              </Tooltip>
            </li>
          )
        )}
      </ul>
    </nav>
  )
}
