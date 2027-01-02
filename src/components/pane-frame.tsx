import type { ReactNode } from "react"
import { FoldHorizontalIcon, UnfoldHorizontalIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

export type PaneContentWidth = "readable" | "full"

export function PaneWidthToggle({
  width,
  onWidthChange,
  className,
}: {
  width: PaneContentWidth
  onWidthChange: (next: PaneContentWidth) => void
  className?: string
}) {
  const isFull = width === "full"
  const label = isFull ? "Use readable length" : "Use full width"

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            aria-pressed={isFull}
            onClick={() => onWidthChange(isFull ? "readable" : "full")}
            className={cn(
              "hidden text-muted-foreground hover:text-foreground sm:inline-flex",
              className
            )}
          >
            {isFull ? (
              <FoldHorizontalIcon aria-hidden="true" />
            ) : (
              <UnfoldHorizontalIcon aria-hidden="true" />
            )}
          </Button>
        }
      />
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  )
}

export function PaneFrame({
  header,
  actions,
  children,
  hidden,
  scrollBody,
  contentWidth,
  className,
  headerClassName,
}: {
  header?: ReactNode
  actions?: ReactNode
  children: ReactNode
  hidden?: boolean
  scrollBody?: boolean
  /** Controls the pane-scoped --pane-content-max-width token for reading surfaces inside this pane. */
  contentWidth?: PaneContentWidth
  className?: string
  headerClassName?: string
}) {
  return (
    <div
      data-slot="pane-frame"
      data-pane-width={contentWidth}
      className={cn(
        "flex h-full min-h-0 flex-col",
        contentWidth === "full" && "[--pane-content-max-width:100%]",
        contentWidth === "readable" &&
          "[--pane-content-max-width:var(--container-reading)]",
        className
      )}
      hidden={hidden}
    >
      {(header || actions) && (
        <div
          className={cn(
            "flex shrink-0 items-center justify-between gap-2 px-3 pt-2",
            headerClassName
          )}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2">{header}</div>
          {actions && (
            <div className="flex shrink-0 items-center gap-1">{actions}</div>
          )}
        </div>
      )}
      <div
        className={cn(
          "flex min-h-0 flex-1 flex-col",
          scrollBody && "overflow-y-auto overscroll-contain [overflow-anchor:none]"
        )}
      >
        {children}
      </div>
    </div>
  )
}
