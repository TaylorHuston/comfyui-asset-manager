import { useId, useRef   } from "react"
import type {KeyboardEvent, ReactNode} from "react";
import { PlusIcon, XIcon  } from "lucide-react"
import type {LucideIcon} from "lucide-react";

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function paneTabIds(groupId: string, tabId: string) {
  const key = `${groupId}-${encodeURIComponent(tabId)}`
  return { tab: `${key}-tab`, panel: `${key}-panel` }
}

export type PaneTabItem = {
  id: string
  label: string
  icon?: LucideIcon
  dirty?: boolean
  failed?: boolean
  closable?: boolean
}

/**
 * Full-width recessed tab bar anchored to the top of a pane.
 * Pair with <TabsList variant="attached"> for static tabs or PaneTabStrip for closable tabs.
 */
export function PaneTabBar({
  children,
  actions,
  leadingInset = false,
  className,
}: {
  children: ReactNode
  actions?: ReactNode
  /** Set true on a pane touching the left edge of WorkspaceFrame so tabs clear the collapsed sidebar toggle. */
  leadingInset?: boolean
  className?: string
}) {
  return (
    <div
      data-slot="pane-tab-bar"
      data-leading-tab-bar={leadingInset ? "true" : undefined}
      className={cn(
        "flex h-10 shrink-0 items-stretch gap-1 bg-background pr-2 shadow-[inset_0_-1px_0_0_var(--sidebar-divider)]",
        leadingInset && "pl-[var(--workspace-leading-inset,0px)]",
        className
      )}
    >
      <div className="flex h-full min-w-0 flex-1 items-stretch gap-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {children}
      </div>
      {actions && (
        <div className="flex shrink-0 items-center gap-1 self-center">
          {actions}
        </div>
      )}
    </div>
  )
}

/**
 * Dynamic attached tab strip for openable/closable items such as editor documents.
 */
export function PaneTabStrip({
  tabs,
  activeId,
  onSelect,
  onClose,
  onAdd,
  addLabel = "New tab",
  label = "Open tabs",
  groupId,
  actions,
  leadingInset = false,
  className,
}: {
  tabs: readonly PaneTabItem[]
  activeId: string | null
  onSelect: (id: string) => void
  onClose?: (id: string) => void
  onAdd?: () => void
  addLabel?: string
  label?: string
  /** Match this id when wiring the tabpanel with paneTabIds(). */
  groupId?: string
  actions?: ReactNode
  leadingInset?: boolean
  className?: string
}) {
  const generatedId = useId()
  const id = groupId ?? generatedId
  const tabRefs = useRef(new Map<string, HTMLButtonElement | null>())
  const addRef = useRef<HTMLButtonElement>(null)

  function closeTab(index: number, moveFocus: boolean) {
    const tab = tabs.at(index)
    if (!tab || !onClose) return
    const next = tab.id === activeId
      ? tabs.at(index + 1) ?? tabs.at(index - 1)
      : tabs.find((item) => item.id === activeId)
    onClose(tab.id)
    if (moveFocus) {
      requestAnimationFrame(() => {
        const target = next ? tabRefs.current.get(next.id) : addRef.current
        target?.focus()
      })
    }
  }

  function focusAndSelect(index: number) {
    const target = tabs.at(index)
    if (!target) return
    onSelect(target.id)
    tabRefs.current.get(target.id)?.focus()
  }

  function handleKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
    tab: PaneTabItem
  ) {
    if (event.key === "ArrowRight") {
      event.preventDefault()
      focusAndSelect((index + 1) % tabs.length)
    } else if (event.key === "ArrowLeft") {
      event.preventDefault()
      focusAndSelect((index - 1 + tabs.length) % tabs.length)
    } else if (event.key === "Home") {
      event.preventDefault()
      focusAndSelect(0)
    } else if (event.key === "End") {
      event.preventDefault()
      focusAndSelect(tabs.length - 1)
    } else if (
      (event.key === "Delete" || event.key === "Backspace") &&
      tab.closable !== false &&
      onClose
    ) {
      event.preventDefault()
      closeTab(index, true)
    }
  }

  return (
    <PaneTabBar
      leadingInset={leadingInset}
      className={className}
      actions={
        onAdd || actions ? (
          <>
            {onAdd && (
              <Button
                ref={addRef}
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={addLabel}
                title={addLabel}
                onClick={onAdd}
                className="text-muted-foreground hover:text-foreground"
              >
                <PlusIcon aria-hidden="true" />
              </Button>
            )}
            {actions}
          </>
        ) : undefined
      }
    >
      {/* Own only the tabs; the adjacent close buttons remain independent actions. */}
      {tabs.length > 0 && (
        <div
          role="tablist"
          aria-label={label}
          aria-owns={tabs.map((tab) => paneTabIds(id, tab.id).tab).join(" ")}
          className="sr-only"
        />
      )}
      <div className="flex h-full items-stretch gap-0">
        {tabs.map((tab, index) => {
          const active = tab.id === activeId
          const closable = tab.closable !== false && Boolean(onClose)
          const Icon = tab.icon
          const status = tab.failed ? "Save failed" : tab.dirty ? "Unsaved changes" : null
          const ids = paneTabIds(id, tab.id)

          return (
            <div
              key={tab.id}
              data-slot="pane-tab"
              data-active={active ? "true" : undefined}
              className={cn(
                "group/tab relative -ml-px flex h-full max-w-52 shrink-0 items-center rounded-none border-0 border-r transition-[color,background-color,border-color] first:ml-0",
                active
                  ? "z-10 border-l border-x-sidebar-divider bg-background font-semibold text-foreground first:border-l-0"
                  : "border-r-sidebar-divider/60 bg-transparent text-muted-foreground hover:text-foreground"
              )}
              onAuxClick={(event) => {
                if (event.button === 1 && closable && onClose) {
                  event.preventDefault()
                  closeTab(index, false)
                }
              }}
            >
              <button
                ref={(node) => {
                  tabRefs.current.set(tab.id, node)
                }}
                type="button"
                role="tab"
                id={ids.tab}
                aria-controls={groupId && active ? ids.panel : undefined}
                aria-describedby={status ? `${ids.tab}-status` : undefined}
                aria-selected={active}
                tabIndex={active || (!activeId && index === 0) ? 0 : -1}
                onClick={() => onSelect(tab.id)}
                onKeyDown={(event) => handleKeyDown(event, index, tab)}
                className={cn(
                  "flex h-full min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-none pl-3 text-xs outline-none focus-visible:z-20 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                  active ? "font-semibold" : "font-medium",
                  closable ? "pr-1" : "pr-4"
                )}
              >
                {Icon && (
                  <Icon
                    aria-hidden="true"
                    className={cn(
                      "size-3.5 shrink-0",
                      active ? "text-foreground/80" : "text-muted-foreground"
                    )}
                  />
                )}
                <span className="truncate">{tab.label}</span>
              </button>

              {status && <span id={`${ids.tab}-status`} className="sr-only">{status}</span>}
              {closable && onClose && (
                <div className="relative mr-1 flex size-6 shrink-0 items-center justify-center">
                  {status && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "pointer-events-none size-1.5 rounded-full transition-opacity group-focus-within/tab:opacity-0 group-hover/tab:opacity-0 pointer-coarse:-translate-y-2 pointer-coarse:translate-x-2",
                        tab.failed ? "bg-destructive" : "bg-accent-ink"
                      )}
                    />
                  )}
                  <button
                    type="button"
                    tabIndex={active ? 0 : -1}
                    aria-label={`Close ${tab.label}`}
                    onClick={(event) => {
                      event.stopPropagation()
                      closeTab(index, true)
                    }}
                    className={cn(
                      "absolute inset-0 flex cursor-pointer items-center justify-center rounded-sm text-muted-foreground transition-opacity outline-none hover:bg-muted hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:opacity-100",
                      status
                        ? "opacity-0 group-focus-within/tab:opacity-100 group-hover/tab:opacity-100"
                        : active
                          ? "opacity-70 hover:opacity-100"
                          : "opacity-0 group-focus-within/tab:opacity-100 group-hover/tab:opacity-100"
                    )}
                  >
                    <XIcon aria-hidden="true" className="size-3" />
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>

    </PaneTabBar>
  )
}
