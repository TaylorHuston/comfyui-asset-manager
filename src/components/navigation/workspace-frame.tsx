import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState
  
  
  
} from "react"
import type {CSSProperties, ReactNode, RefObject} from "react";

import { useAppFrame } from "@/components/navigation/app-frame"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

const WorkspaceMobileBarContext = createContext<HTMLDivElement | null>(null)

export function useWorkspaceMobileBar() {
  return useContext(WorkspaceMobileBarContext)
}

export type WorkspaceFrameProps = {
  /** Optional header row inside the left sidebar; shares a single top row with the desktop toggle. */
  sidebarHeader?: ReactNode
  /** Optional collapsible left sidebar body. Omit for sidebar-free layouts. */
  sidebar?: ReactNode
  /** Desktop sidebar width (defaults to 264px). */
  sidebarWidth?: string
  /** Accessible landmark label for the left sidebar. */
  sidebarLabel?: string
  /** Accessible label for the sidebar toggle button. */
  sidebarTriggerLabel?: string
  /** Optional leading element in the mobile drawer when used standalone. */
  mobileSidebarStart?: ReactNode
  /** Controlled or uncontrolled desktop sidebar open state. */
  defaultSidebarOpen?: boolean
  sidebarOpen?: boolean
  onSidebarOpenChange?: (open: boolean) => void
  /** Closes the mobile navigation drawer whenever this value changes (e.g. router location.key). */
  closeMobileOnChange?: unknown
  /** "scroll" lets main scroll vertically (pages); "fill" locks main to full height (panes). */
  mainScroll?: "scroll" | "fill"
  className?: string
  children: ReactNode
}

export function WorkspaceFrame(props: WorkspaceFrameProps) {
  const frame = useAppFrame()
  const {
    defaultSidebarOpen = true,
    sidebarOpen,
    onSidebarOpenChange,
    sidebar,
    sidebarHeader,
  } = props
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultSidebarOpen)
  const open = sidebarOpen ?? uncontrolledOpen
  const hasSidebar = Boolean(sidebar || sidebarHeader)

  function handleOpenChange(next: boolean) {
    if (sidebarOpen === undefined) {
      setUncontrolledOpen(next)
    }
    onSidebarOpenChange?.(next)
  }

  if (!hasSidebar) {
    return (
      <div
        className={cn(
          "flex min-h-0 min-w-0 flex-1 flex-col bg-background",
          !frame && "h-dvh",
          props.className
        )}
      >
        {!frame?.hasOuterChrome && <SkipToMainLink />}
        <main
          id="workspace-main"
          tabIndex={-1}
          data-slot="workspace-main"
          className={cn(
            "relative flex min-h-0 min-w-0 flex-1 flex-col overscroll-contain bg-background outline-none",
            props.mainScroll === "fill" ? "overflow-hidden" : "overflow-y-auto"
          )}
        >
          {props.children}
        </main>
      </div>
    )
  }

  return (
    <SidebarProvider
      open={open}
      onOpenChange={handleOpenChange}
      className={cn(
        "min-h-0 flex-1 overflow-hidden",
        !frame && "h-dvh",
        props.className
      )}
    >
      <WorkspaceFrameInner {...props} />
    </SidebarProvider>
  )
}

function SkipToMainLink() {
  return (
    <a
      href="#workspace-main"
      className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:ring-2 focus:ring-ring"
    >
      Skip to main content
    </a>
  )
}

function WorkspaceSidebarToggle({
  sidebarId,
  label,
  triggerRef,
  tooltipSide = "right",
  className,
}: {
  sidebarId: string
  label: string
  triggerRef: RefObject<HTMLButtonElement | null>
  tooltipSide?: "right" | "bottom"
  className?: string
}) {
  const { isMobile, open, openMobile } = useSidebar()
  const sidebarName = label.toLowerCase()
  const actionLabel = isMobile
    ? label
    : `${open ? "Collapse" : "Expand"} ${sidebarName}`

  const trigger = (
    <SidebarTrigger
      ref={triggerRef}
      variant="ghost"
      className={cn(
        "size-7 shrink-0 text-muted-foreground hover:text-foreground aria-expanded:bg-transparent aria-expanded:text-muted-foreground hover:aria-expanded:bg-muted hover:aria-expanded:text-foreground dark:hover:aria-expanded:bg-muted/50",
        className
      )}
      aria-label={actionLabel}
      aria-controls={isMobile ? undefined : sidebarId}
      aria-expanded={isMobile ? openMobile : open}
      onClick={() => {
        if (!isMobile) {
          requestAnimationFrame(() =>
            triggerRef.current?.focus({ preventScroll: true })
          )
        }
      }}
    />
  )

  if (isMobile) {
    return trigger
  }

  return (
    <Tooltip>
      <TooltipTrigger render={trigger} />
      <TooltipContent side={tooltipSide}>{actionLabel}</TooltipContent>
    </Tooltip>
  )
}

function WorkspaceFrameInner({
  sidebarHeader,
  sidebar,
  sidebarWidth = "264px",
  sidebarLabel = "Workspace navigation",
  sidebarTriggerLabel = "Navigation",
  mobileSidebarStart,
  closeMobileOnChange,
  mainScroll = "scroll",
  children,
}: WorkspaceFrameProps) {
  const frame = useAppFrame()
  const { isMobile, open, openMobile, setOpenMobile } = useSidebar()
  const sidebarId = useId()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [mobileBarSlot, setMobileBarSlot] = useState<HTMLDivElement | null>(
    null
  )

  const drawerStart = frame?.mobileRail ?? mobileSidebarStart

  useEffect(() => {
    setOpenMobile(false)
  }, [closeMobileOnChange, setOpenMobile])

  const desktopCollapsed = !isMobile && !open

  return (
    <div
      data-slot="workspace-frame"
      className="flex min-h-0 min-w-0 flex-1 overflow-hidden bg-background"
    >
      {!frame?.hasOuterChrome && <SkipToMainLink />}

      {!isMobile && (
        <aside
          id={sidebarId}
          aria-label={sidebarLabel}
          inert={!open}
          data-slot="workspace-sidebar"
          data-state={open ? "expanded" : "collapsed"}
          style={{ "--workspace-sidebar-width": sidebarWidth } as CSSProperties}
          className={cn(
            "hidden shrink-0 overflow-hidden bg-sidebar text-sidebar-foreground transition-[width] duration-200 ease-linear motion-reduce:transition-none md:block",
            open
              ? "w-(--workspace-sidebar-width) border-r border-sidebar-divider"
              : "w-0 border-r-0"
          )}
        >
          <div className="flex h-full w-(--workspace-sidebar-width) flex-col overflow-hidden overscroll-contain">
            <div className="flex shrink-0 items-start justify-between gap-2 px-3 pt-3">
              <div className="min-w-0 flex-1">{sidebarHeader}</div>
              {open && (
                <WorkspaceSidebarToggle
                  sidebarId={sidebarId}
                  label={sidebarTriggerLabel}
                  triggerRef={triggerRef}
                  tooltipSide="right"
                />
              )}
            </div>
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              {sidebar}
            </div>
          </div>
        </aside>
      )}

      {isMobile && (
        <Sheet open={openMobile} onOpenChange={setOpenMobile}>
          <SheetContent
            side="left"
            data-workspace-drawer=""
            finalFocus={triggerRef}
            className="max-w-80 overscroll-contain bg-sidebar p-0 pt-12 text-sidebar-foreground data-[side=left]:w-[85vw]"
          >
            <SheetHeader className="sr-only">
              <SheetTitle>{sidebarLabel}</SheetTitle>
              <SheetDescription>
                Displays the mobile navigation sidebar.
              </SheetDescription>
            </SheetHeader>
            <div className="flex h-full min-h-0">
              {drawerStart}
              <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                {sidebarHeader && (
                  <div className="shrink-0 px-3 pt-3">{sidebarHeader}</div>
                )}
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                  {sidebar}
                </div>
              </div>
            </div>
          </SheetContent>
        </Sheet>
      )}

      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        {isMobile && (
          <div
            data-slot="workspace-bar"
            className="flex shrink-0 items-center justify-between gap-2 px-3 py-2"
          >
            <WorkspaceSidebarToggle
              sidebarId={sidebarId}
              label={sidebarTriggerLabel}
              triggerRef={triggerRef}
            />
            <div
              ref={setMobileBarSlot}
              className="ml-auto flex shrink-0 items-center gap-2"
            />
          </div>
        )}
        {desktopCollapsed && (
          <div
            data-slot="workspace-collapsed-toggle"
            className="absolute top-1.5 left-2.5 z-20"
          >
            <WorkspaceSidebarToggle
              sidebarId={sidebarId}
              label={sidebarTriggerLabel}
              triggerRef={triggerRef}
              tooltipSide="bottom"
            />
          </div>
        )}
        <WorkspaceMobileBarContext.Provider
          value={isMobile ? mobileBarSlot : null}
        >
          <main
            id="workspace-main"
            tabIndex={-1}
            data-slot="workspace-main"
            className={cn(
              "relative flex min-h-0 min-w-0 flex-1 flex-col overscroll-contain bg-background outline-none",
              mainScroll === "fill" ? "overflow-hidden" : "overflow-y-auto",
              desktopCollapsed &&
                "[--workspace-leading-inset:2.5rem] [&:not(:has([data-leading-tab-bar]))]:pl-11"
            )}
          >
            {children}
          </main>
        </WorkspaceMobileBarContext.Provider>
      </div>
    </div>
  )
}
