import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
  
} from "react"
import type {ReactNode} from "react";
import { createPortal } from "react-dom"
import { Columns2Icon, Rows2Icon, ScanIcon } from "lucide-react"
import { useGroupRef } from "react-resizable-panels"

import { useWorkspaceMobileBar } from "@/components/navigation/workspace-frame"
import {
  PaneFrame,
  PaneWidthToggle
  
} from "@/components/pane-frame"
import type {PaneContentWidth} from "@/components/pane-frame";
import { Button } from "@/components/ui/button"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

export type PaneControls = {
  /** Ready-to-render pane header actions (optional width toggle + maximize/restore). */
  action?: ReactNode
  /** True when this pane currently touches the top-left edge of WorkspaceFrame. */
  isLeadingEdge?: boolean
  /** True when the split container currently fits both panes side by side (or stacked). */
  canSplit: boolean
  /** Current reading-width setting for this pane. */
  contentWidth: PaneContentWidth
  /** Updates this pane's reading-width setting. */
  setContentWidth: (width: PaneContentWidth) => void
}

export type WorkspacePane = {
  label: string
  header?: ReactNode
  content: ReactNode | ((controls: PaneControls) => ReactNode)
  scrollBody?: boolean
  /** Set false when nesting panes to avoid duplicate maximize icons. */
  allowMaximize?: boolean
  /** Adds a pane-level toggle between readable line length and full width. */
  allowWidthToggle?: boolean
  /** Initial content width mode for this pane (defaults to "readable"). */
  defaultContentWidth?: PaneContentWidth
}

type PaneView = "primary" | "split" | "secondary"

const defaultSplitRatio: readonly [number, number] = [60, 40]
const defaultMinSizes: readonly [number, number] = [340, 300]

export function WorkspacePanes({
  primary,
  secondary,
  secondaryOpen = true,
  defaultSplit = defaultSplitRatio,
  minSizes = defaultMinSizes,
  splitMinimumWidth = 760,
  orientation = "horizontal",
  dockMobileSwitcher = true,
  narrowView,
  onNarrowViewChange,
}: {
  primary: WorkspacePane
  secondary?: WorkspacePane
  secondaryOpen?: boolean
  defaultSplit?: readonly [number, number]
  minSizes?: readonly [number, number]
  splitMinimumWidth?: number
  orientation?: "horizontal" | "vertical"
  dockMobileSwitcher?: boolean
  narrowView?: "primary" | "secondary"
  onNarrowViewChange?: (view: "primary" | "secondary") => void
}) {
  if (!secondary) {
    return <SingleWorkspacePane pane={primary} />
  }

  return (
    <SplitWorkspace
      primary={primary}
      secondary={secondary}
      secondaryOpen={secondaryOpen}
      defaultSplit={defaultSplit}
      minSizes={minSizes}
      splitMinimumWidth={splitMinimumWidth}
      orientation={orientation}
      allowMobileDock={dockMobileSwitcher}
      controlledNarrowView={narrowView}
      onNarrowViewChange={onNarrowViewChange}
    />
  )
}

function SingleWorkspacePane({ pane }: { pane: WorkspacePane }) {
  const [contentWidth, setContentWidth] = useState<PaneContentWidth>(
    pane.defaultContentWidth ?? "readable"
  )
  const widthToggle = pane.allowWidthToggle ? (
    <PaneWidthToggle width={contentWidth} onWidthChange={setContentWidth} />
  ) : undefined

  if (typeof pane.content === "function") {
    return (
      <div
        data-pane-width={contentWidth}
        className={cn(
          "flex h-full min-h-0 flex-1 flex-col",
          contentWidth === "full" && "[--pane-content-max-width:100%]"
        )}
      >
        {pane.content({
          action: widthToggle,
          isLeadingEdge: true,
          canSplit: true,
          contentWidth,
          setContentWidth,
        })}
      </div>
    )
  }

  return (
    <PaneFrame
      header={pane.header}
      actions={widthToggle}
      scrollBody={pane.scrollBody}
      contentWidth={contentWidth}
    >
      {pane.content}
    </PaneFrame>
  )
}

function SplitWorkspace({
  primary,
  secondary,
  secondaryOpen,
  defaultSplit,
  minSizes,
  splitMinimumWidth,
  orientation,
  allowMobileDock,
  controlledNarrowView,
  onNarrowViewChange,
}: {
  primary: WorkspacePane
  secondary: WorkspacePane
  secondaryOpen: boolean
  defaultSplit: readonly [number, number]
  minSizes: readonly [number, number]
  splitMinimumWidth: number
  orientation: "horizontal" | "vertical"
  allowMobileDock: boolean
  controlledNarrowView?: Exclude<PaneView, "split">
  onNarrowViewChange?: (view: Exclude<PaneView, "split">) => void
}) {
  const id = useId()
  const primaryId = `${id}-primary`
  const secondaryId = `${id}-secondary`
  const [primaryDefault, secondaryDefault] = defaultSplit
  const [primaryMinSize, secondaryMinSize] = minSizes
  const splitLayout = useMemo(
    () => ({ [primaryId]: primaryDefault, [secondaryId]: secondaryDefault }),
    [primaryId, secondaryId, primaryDefault, secondaryDefault]
  )
  const initialLayout = useMemo(
    () => ({ [primaryId]: 100, [secondaryId]: 0 }),
    [primaryId, secondaryId]
  )
  const group = useGroupRef()
  const area = useRef<HTMLDivElement>(null)
  const primaryControl = useRef<HTMLButtonElement>(null)
  const secondaryControl = useRef<HTMLButtonElement>(null)
  const lastSplit = useRef<Record<string, number>>(splitLayout)
  const mobileBarSlot = useWorkspaceMobileBar()
  const [canSplit, setCanSplit] = useState(false)
  const [desktopView, setDesktopView] = useState<PaneView>("split")
  const [uncontrolledNarrowView, setUncontrolledNarrowView] =
    useState<Exclude<PaneView, "split">>("primary")
  const narrowView = controlledNarrowView ?? uncontrolledNarrowView

  function setNarrowView(
    next:
      | Exclude<PaneView, "split">
      | ((current: Exclude<PaneView, "split">) => Exclude<PaneView, "split">),
  ) {
    const resolved =
      typeof next === "function" ? next(narrowView) : next
    if (controlledNarrowView === undefined) {
      setUncontrolledNarrowView(resolved)
    }
    onNarrowViewChange?.(resolved)
  }
  const [primaryWidth, setPrimaryWidth] = useState<PaneContentWidth>(
    primary.defaultContentWidth ?? "readable"
  )
  const [secondaryWidth, setSecondaryWidth] = useState<PaneContentWidth>(
    secondary.defaultContentWidth ?? "readable"
  )
  const view: PaneView = !secondaryOpen
    ? "primary"
    : canSplit
      ? desktopView
      : narrowView
  const split = secondaryOpen && view === "split"
  const dockMobileSwitcher = Boolean(
    allowMobileDock && secondaryOpen && !canSplit && mobileBarSlot
  )

  useEffect(() => {
    const element = area.current
    if (!element) return
    const axis = orientation === "vertical" ? "height" : "width"
    const observer = new ResizeObserver(([entry]) => {
      setCanSplit(entry.contentRect[axis] >= splitMinimumWidth)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [orientation, splitMinimumWidth])

  useLayoutEffect(() => {
    // Resizable re-registers panel constraints when the minimum sizes change.
    const frame = requestAnimationFrame(() => {
      group.current?.setLayout(
        split
          ? lastSplit.current
          : {
              [primaryId]: view === "primary" ? 100 : 0,
              [secondaryId]: view === "secondary" ? 100 : 0,
            }
      )
    })
    return () => cancelAnimationFrame(frame)
  }, [group, primaryId, secondaryId, split, view])

  const dockedSwitcher =
    dockMobileSwitcher && mobileBarSlot
      ? createPortal(
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              setNarrowView((current) =>
                current === "primary" ? "secondary" : "primary"
              )
            }
          >
            Show {narrowView === "primary" ? secondary.label : primary.label}
          </Button>,
          mobileBarSlot
        )
      : null

  function renderPane(
    side: "primary" | "secondary",
    pane: WorkspacePane,
    other: WorkspacePane
  ) {
    const isHidden = !split && view !== side
    const control = side === "primary" ? primaryControl : secondaryControl
    const label = split ? `Maximize ${pane.label}` : "Restore split"
    const contentWidth = side === "primary" ? primaryWidth : secondaryWidth
    const setContentWidth =
      side === "primary" ? setPrimaryWidth : setSecondaryWidth

    const RestoreSplitIcon =
      orientation === "vertical" ? Rows2Icon : Columns2Icon

    const splitControl =
      !secondaryOpen ||
      dockMobileSwitcher ||
      (canSplit && (isHidden || pane.allowMaximize === false))
        ? undefined
        : canSplit ? (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    ref={control}
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={label}
                    className="text-muted-foreground hover:text-foreground"
                    onClick={() => {
                      setDesktopView(split ? side : "split")
                      if (split) setNarrowView(side)
                    }}
                  >
                    {split ? (
                      <ScanIcon aria-hidden="true" />
                    ) : (
                      <RestoreSplitIcon aria-hidden="true" />
                    )}
                  </Button>
                }
              />
              <TooltipContent side="bottom">{label}</TooltipContent>
            </Tooltip>
          ) : (
            <Button
              ref={control}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const next = side === "primary" ? "secondary" : "primary"
                setNarrowView(next)
                requestAnimationFrame(() =>
                  (next === "primary"
                    ? primaryControl
                    : secondaryControl
                  ).current?.focus({ preventScroll: true })
                )
              }}
            >
              Show {other.label}
            </Button>
          )

    const widthControl =
      pane.allowWidthToggle && !isHidden ? (
        <PaneWidthToggle
          width={contentWidth}
          onWidthChange={setContentWidth}
        />
      ) : undefined

    const paneAction =
      widthControl || splitControl ? (
        <>
          {widthControl}
          {splitControl}
        </>
      ) : undefined

    const isLeadingEdge =
      side === "primary" ? view !== "secondary" : view === "secondary"

    if (typeof pane.content === "function") {
      return (
        <div
          data-pane-width={contentWidth}
          className={cn(
            "flex h-full min-h-0 flex-col",
            contentWidth === "full" && "[--pane-content-max-width:100%]"
          )}
          hidden={isHidden}
        >
          {pane.content({
            action: paneAction,
            isLeadingEdge,
            canSplit,
            contentWidth,
            setContentWidth,
          })}
        </div>
      )
    }

    return (
      <PaneFrame
        hidden={isHidden}
        scrollBody={pane.scrollBody}
        header={pane.header}
        actions={paneAction}
        contentWidth={contentWidth}
      >
        {pane.content}
      </PaneFrame>
    )
  }

  return (
    <div ref={area} className="flex min-h-0 min-w-0 flex-1 flex-col">
      {dockedSwitcher}
      <ResizablePanelGroup
        groupRef={group}
        orientation={orientation}
        defaultLayout={initialLayout}
        onLayoutChanged={(layout, meta) => {
          if (split && meta.isUserInteraction) lastSplit.current = layout
        }}
        className="h-auto min-h-0 flex-1"
      >
        <ResizablePanel
          id={primaryId}
          minSize={split ? primaryMinSize : 0}
          inert={view === "secondary"}
        >
          {renderPane("primary", primary, secondary)}
        </ResizablePanel>
        <ResizableHandle
          aria-label={`Resize ${primary.label} and ${secondary.label} panes`}
          disabled={!split}
          className={split ? "bg-sidebar-divider" : "hidden"}
          withHandle
        />
        <ResizablePanel
          id={secondaryId}
          minSize={split ? secondaryMinSize : 0}
          inert={view === "primary"}
        >
          {renderPane("secondary", secondary, primary)}
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  )
}
