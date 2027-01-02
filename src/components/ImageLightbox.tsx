import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react'
import { createPortal } from 'react-dom'
import { XIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { GalleryAsset } from '@/types'

type ImageLightboxProps = {
  asset: GalleryAsset
  open: boolean
  onClose: () => void
  returnFocusRef?: RefObject<HTMLElement | null>
}

const DRAG_THRESHOLD_PX = 4

/**
 * Full-viewport 1:1 native-pixel image preview overlay with mouse drag and
 * native scroll/touch panning. Zoom controls are intentionally deferred.
 */
export function ImageLightbox({
  asset,
  open,
  onClose,
  returnFocusRef,
}: ImageLightboxProps) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)

  const [measuredDims, setMeasuredDims] = useState<{
    assetId: string
    width: number
    height: number
  } | null>(null)
  const [dragging, setDragging] = useState(false)

  const dragStateRef = useRef<{
    active: boolean
    pointerId: number | null
    startX: number
    startY: number
    startScrollLeft: number
    startScrollTop: number
    moved: boolean
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startScrollLeft: 0,
    startScrollTop: 0,
    moved: false,
  })
  const suppressNextBackdropClickRef = useRef(false)

  const naturalDims =
    measuredDims && measuredDims.assetId === asset.id
      ? { width: measuredDims.width, height: measuredDims.height }
      : asset.width && asset.height
        ? { width: asset.width, height: asset.height }
        : null

  const centerViewport = useCallback(() => {
    const el = viewportRef.current
    if (!el) return
    el.scrollLeft = Math.max(
      0,
      Math.floor((el.scrollWidth - el.clientWidth) / 2),
    )
    el.scrollTop = Math.max(
      0,
      Math.floor((el.scrollHeight - el.clientHeight) / 2),
    )
  }, [])

  const syncImageDimsAndCenter = useCallback(() => {
    const img = imgRef.current
    if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
      setMeasuredDims({
        assetId: asset.id,
        width: img.naturalWidth,
        height: img.naturalHeight,
      })
    }
    requestAnimationFrame(() => {
      centerViewport()
    })
  }, [asset.id, centerViewport])

  useEffect(() => {
    if (!open) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeButtonRef.current?.focus({ preventScroll: true })

    if (imgRef.current?.complete) {
      syncImageDimsAndCenter()
    } else {
      requestAnimationFrame(() => {
        centerViewport()
      })
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown, true)
    const triggerToRestore = returnFocusRef?.current ?? null

    return () => {
      window.removeEventListener('keydown', handleKeyDown, true)
      document.body.style.overflow = previousOverflow
      triggerToRestore?.focus({ preventScroll: true })
    }
  }, [open, onClose, returnFocusRef, centerViewport, syncImageDimsAndCenter])

  if (!open || typeof document === 'undefined') {
    return null
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    // Let touch devices use native scroll panning; drag-pan for mouse/pen.
    if (event.pointerType === 'touch' || event.button !== 0) return
    const el = viewportRef.current
    if (!el) return

    dragStateRef.current = {
      active: true,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startScrollLeft: el.scrollLeft,
      startScrollTop: el.scrollTop,
      moved: false,
    }
    suppressNextBackdropClickRef.current = false
    el.setPointerCapture(event.pointerId)
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const state = dragStateRef.current
    if (!state.active || state.pointerId !== event.pointerId) return
    const el = viewportRef.current
    if (!el) return

    const dx = event.clientX - state.startX
    const dy = event.clientY - state.startY
    if (
      !state.moved &&
      Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX
    ) {
      state.moved = true
      setDragging(true)
    }

    if (state.moved) {
      el.scrollLeft = state.startScrollLeft - dx
      el.scrollTop = state.startScrollTop - dy
    }
  }

  function finishDrag(event: ReactPointerEvent<HTMLDivElement>) {
    const state = dragStateRef.current
    if (!state.active || state.pointerId !== event.pointerId) return
    const el = viewportRef.current
    if (el && el.hasPointerCapture(event.pointerId)) {
      el.releasePointerCapture(event.pointerId)
    }
    if (state.moved) {
      suppressNextBackdropClickRef.current = true
    }
    dragStateRef.current = {
      active: false,
      pointerId: null,
      startX: 0,
      startY: 0,
      startScrollLeft: 0,
      startScrollTop: 0,
      moved: false,
    }
    setDragging(false)
  }

  function handleViewportClick(event: React.MouseEvent<HTMLDivElement>) {
    if (suppressNextBackdropClickRef.current) {
      suppressNextBackdropClickRef.current = false
      return
    }
    if (event.target === event.currentTarget) {
      onClose()
    }
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Full-resolution preview: ${asset.filename}`}
      data-slot="image-lightbox"
      className="fixed inset-0 z-[70] bg-black/92 text-white"
    >
      <div className="pointer-events-none fixed inset-x-0 top-0 z-10 flex items-center justify-between gap-3 p-3">
        <div className="pointer-events-auto flex min-w-0 items-center gap-2 rounded-lg bg-black/75 px-3 py-1.5 text-xs text-white/90 ring-1 ring-white/15 backdrop-blur-xs">
          <span className="truncate font-mono font-medium">
            {asset.filename}
          </span>
          {naturalDims && (
            <span className="shrink-0 font-mono text-white/70 tabular-nums">
              {naturalDims.width} × {naturalDims.height}
            </span>
          )}
          <Badge
            variant="secondary"
            className="shrink-0 bg-white/15 text-white hover:bg-white/15"
          >
            1:1
          </Badge>
        </div>

        <Button
          ref={closeButtonRef}
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Close full-resolution preview"
          onClick={onClose}
          className="pointer-events-auto shrink-0 bg-black/75 text-white ring-1 ring-white/15 hover:bg-white/20 hover:text-white"
        >
          <XIcon aria-hidden="true" />
        </Button>
      </div>

      <div
        ref={viewportRef}
        data-slot="image-lightbox-viewport"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onClick={handleViewportClick}
        className={`flex h-full w-full overflow-auto select-none ${
          dragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        <img
          ref={imgRef}
          key={asset.id}
          src={`/api/gallery/${asset.id}`}
          alt={asset.filename}
          draggable={false}
          onLoad={syncImageDimsAndCenter}
          style={
            naturalDims
              ? {
                  width: `${naturalDims.width}px`,
                  height: `${naturalDims.height}px`,
                }
              : undefined
          }
          className="m-auto block max-w-none shrink-0"
        />
      </div>
    </div>,
    document.body,
  )
}
