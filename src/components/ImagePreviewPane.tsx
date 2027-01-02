import { useCallback, useRef, useState } from 'react'
import {
  AlertCircleIcon,
  ImageIcon,
  ImageOffIcon,
  SlidersHorizontalIcon,
} from 'lucide-react'
import { ImageLightbox } from '@/components/ImageLightbox'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import type { GalleryAsset } from '@/types'

type ImagePreviewPaneProps = {
  asset: GalleryAsset | null
  isLoadedInPrompt: boolean
  onLoadIntoPrompt: (asset: GalleryAsset) => void
}

/**
 * Right-pane fitted image preview. Resizes the selected gallery image to fit
 * within the pane without cropping, and opens the 1:1 full-resolution lightbox
 * when the image is clicked.
 */
export function ImagePreviewPane({
  asset,
  isLoadedInPrompt,
  onLoadIntoPrompt,
}: ImagePreviewPaneProps) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [failedAssetKey, setFailedAssetKey] = useState<string | null>(null)
  const [lightboxState, setLightboxState] = useState<{
    assetKey: string
    open: boolean
  } | null>(null)

  const handleCloseLightbox = useCallback(() => {
    setLightboxState((prev) => (prev ? { ...prev, open: false } : null))
  }, [])

  if (!asset) {
    return (
      <div className="flex h-full min-h-0 flex-1 items-center justify-center">
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ImageIcon aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>No image selected</EmptyTitle>
            <EmptyDescription>
              Select an image from the gallery to preview it.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    )
  }

  const assetKey = `${asset.id}:${asset.mtimeMs}`
  const hasLoadError = failedAssetKey === assetKey
  const isLightboxOpen =
    !hasLoadError &&
    lightboxState !== null &&
    lightboxState.open &&
    lightboxState.assetKey === assetKey

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col gap-3">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="min-w-0 font-mono text-xs font-medium text-foreground [overflow-wrap:anywhere]">
            {asset.filename}
          </span>
          {asset.width && asset.height && (
            <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
              {asset.width} × {asset.height}
            </span>
          )}
          {isLoadedInPrompt && (
            <Badge variant="secondary" className="shrink-0">
              Loaded in Prompt
            </Badge>
          )}
        </div>

        <Button
          type="button"
          size="sm"
          variant={isLoadedInPrompt ? 'outline' : 'default'}
          disabled={!asset.isAnimaCompatible}
          onClick={() => onLoadIntoPrompt(asset)}
          className="shrink-0"
        >
          <SlidersHorizontalIcon
            data-icon="inline-start"
            aria-hidden="true"
          />
          Load into Prompt
        </Button>
      </div>

      {!asset.isAnimaCompatible && !hasLoadError && (
        <div
          role="status"
          className="flex min-w-0 items-start gap-2 rounded-lg bg-card px-3 py-2 text-xs text-muted-foreground"
        >
          <AlertCircleIcon
            aria-hidden="true"
            className="mt-0.5 size-3.5 shrink-0"
          />
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {asset.incompatibleReason ??
              'No loadable workflow metadata embedded in this PNG.'}
          </span>
        </div>
      )}

      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl bg-card p-2">
        {hasLoadError ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ImageOffIcon aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>Image could not be displayed</EmptyTitle>
              <EmptyDescription>
                This file could not be decoded as a valid PNG image.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <button
            ref={triggerRef}
            type="button"
            aria-label={`Inspect ${asset.filename} at 1:1 full resolution`}
            onClick={() =>
              setLightboxState({ assetKey, open: true })
            }
            className="flex h-full w-full cursor-zoom-in items-center justify-center overflow-hidden rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <img
              key={assetKey}
              src={`/api/gallery/${asset.id}?v=${asset.mtimeMs}`}
              alt={asset.filename}
              onError={() => setFailedAssetKey(assetKey)}
              className="max-h-full max-w-full object-contain"
            />
          </button>
        )}
      </div>

      <ImageLightbox
        asset={asset}
        open={isLightboxOpen}
        onClose={handleCloseLightbox}
        returnFocusRef={triggerRef}
      />
    </div>
  )
}
