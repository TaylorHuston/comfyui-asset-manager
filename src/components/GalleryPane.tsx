import { useState } from 'react'
import {
  AlertCircleIcon,
  ArrowDownWideNarrowIcon,
  ArrowUpNarrowWideIcon,
  FolderOpenIcon,
  ImageOffIcon,
  RefreshCwIcon,
  SearchIcon,
  SlidersHorizontalIcon,
} from 'lucide-react'

import { MultiSelectList } from '@/components/MultiSelectList'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { isDateRangeInverted } from '@/lib/date-range'
import type {
  GalleryAsset,
  GalleryDatePreset,
  GalleryListResult,
  GallerySort,
} from '@/types'
import { cn } from '@/lib/utils'

const DATE_PRESETS: readonly { value: Exclude<GalleryDatePreset, 'custom'>; label: string }[] = [
  { value: 'any', label: 'Any time' },
  { value: 'today', label: 'Today' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
]

export type GalleryPaneProps = {
  gallery: GalleryListResult
  search: string
  selectedModels: string[]
  selectedSamplers: string[]
  selectedSchedulers: string[]
  datePreset: GalleryDatePreset
  dateFrom: string
  dateTo: string
  sort: GallerySort
  loading: boolean
  selectedAssetId: string | null
  onSearchChange: (next: string) => void
  onModelsChange: (next: string[]) => void
  onSamplersChange: (next: string[]) => void
  onSchedulersChange: (next: string[]) => void
  onDatePresetChange: (preset: Exclude<GalleryDatePreset, 'custom'>) => void
  onDateFromChange: (next: string) => void
  onDateToChange: (next: string) => void
  onSortChange: (sort: GallerySort) => void
  onClearFilters: () => void
  onClearModalFilters: () => void
  onRescan: () => void
  onLoadMore: () => void
  onSelectAsset: (asset: GalleryAsset) => void
}

export function GalleryPane({
  gallery,
  search,
  selectedModels,
  selectedSamplers,
  selectedSchedulers,
  datePreset,
  dateFrom,
  dateTo,
  sort,
  loading,
  selectedAssetId,
  onSearchChange,
  onModelsChange,
  onSamplersChange,
  onSchedulersChange,
  onDatePresetChange,
  onDateFromChange,
  onDateToChange,
  onSortChange,
  onClearFilters,
  onClearModalFilters,
  onRescan,
  onLoadMore,
  onSelectAsset,
}: GalleryPaneProps) {
  const [filtersOpen, setFiltersOpen] = useState(false)

  const hasDateFilter = Boolean(dateFrom.trim() || dateTo.trim())
  const dateRangeInverted = isDateRangeInverted(dateFrom, dateTo)
  const activeFacetCount =
    selectedModels.length +
    selectedSamplers.length +
    selectedSchedulers.length +
    (hasDateFilter ? 1 : 0)
  const hasActiveFilters = search.trim().length > 0 || activeFacetCount > 0

  if (!gallery.configured) {
    return (
      <div className="flex flex-1 items-center justify-center py-8">
        <Empty className="max-w-md">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FolderOpenIcon aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>Gallery folder not configured</EmptyTitle>
            <EmptyDescription>
              Set <code className="font-mono text-xs">COMFYUI_OUTPUT_DIR</code>{' '}
              on the server to browse and filter ComfyUI PNG outputs. Prompt
              Builder, Batch Preview, and Diagnostics remain fully usable.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    )
  }

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4">
      {gallery.error && (
        <Alert variant="destructive" role="alert">
          <AlertCircleIcon aria-hidden="true" />
          <AlertDescription>{gallery.error}</AlertDescription>
        </Alert>
      )}

      <div className="grid min-w-0 grid-cols-1 gap-2.5">
        <div className="flex flex-col gap-2 @lg/gallery:flex-row @lg/gallery:items-center">
          <div className="relative w-full min-w-0 @lg/gallery:flex-1">
            <SearchIcon
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              aria-label="Search gallery"
              placeholder="Search prompts or filenames…"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              className="bg-background pl-8 dark:bg-input/30"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 @lg/gallery:shrink-0">
            <Button
              type="button"
              variant={activeFacetCount > 0 ? 'secondary' : 'outline'}
              size="sm"
              onClick={() => setFiltersOpen(true)}
            >
              <SlidersHorizontalIcon data-icon="inline-start" aria-hidden="true" />
              Filters
              {activeFacetCount > 0 && (
                <Badge variant="default" className="ml-0.5 tabular-nums">
                  {activeFacetCount}
                </Badge>
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                onSortChange(sort === 'newest' ? 'oldest' : 'newest')
              }
            >
              {sort === 'newest' ? (
                <ArrowDownWideNarrowIcon data-icon="inline-start" aria-hidden="true" />
              ) : (
                <ArrowUpNarrowWideIcon data-icon="inline-start" aria-hidden="true" />
              )}
              {sort === 'newest' ? 'Newest first' : 'Oldest first'}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={onRescan}
            >
              <RefreshCwIcon
                data-icon="inline-start"
                aria-hidden="true"
                className={loading ? 'animate-spin' : undefined}
              />
              Refresh
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="tabular-nums">
            Showing {gallery.filteredCount} of {gallery.totalCount}{' '}
            {gallery.totalCount === 1 ? 'image' : 'images'}
          </span>
          {hasActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={onClearFilters}
            >
              Clear filters
            </Button>
          )}
        </div>
      </div>

      {gallery.totalCount === 0 && gallery.error ? null : gallery.totalCount ===
        0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ImageOffIcon aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>No images in output folder</EmptyTitle>
            <EmptyDescription>
              Queue a batch in the Builder or generate images in ComfyUI, then
              refresh to inspect them here.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button type="button" variant="outline" onClick={onRescan}>
              Refresh
            </Button>
          </EmptyContent>
        </Empty>
      ) : gallery.filteredCount === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>No matching images</EmptyTitle>
            <EmptyDescription>
              Adjust your search text or facet filters to see matching outputs.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button type="button" variant="outline" onClick={onClearFilters}>
              Clear filters
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <>
          <div
            aria-label="Gallery images"
            className="grid grid-cols-2 gap-3 @md/gallery:grid-cols-3 @xl/gallery:grid-cols-4"
          >
            {gallery.items.map((asset) => {
              const isSelected = selectedAssetId === asset.id
              return (
                <button
                  key={asset.id}
                  type="button"
                  title={asset.relPath}
                  aria-pressed={isSelected}
                  onClick={() => onSelectAsset(asset)}
                  className={cn(
                    'group relative aspect-square w-full overflow-hidden rounded-xl bg-muted/40 transition-shadow outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    isSelected && 'ring-2 ring-primary',
                  )}
                >
                  <img
                    src={`/api/gallery/${asset.id}?v=${asset.mtimeMs}`}
                    alt={asset.filename}
                    loading="lazy"
                    className="size-full object-cover transition-transform duration-150 group-hover:scale-[1.02]"
                  />
                </button>
              )
            })}
          </div>

          {gallery.items.length < gallery.filteredCount && (
            <div className="flex justify-center pt-1">
              <Button
                type="button"
                variant="outline"
                disabled={loading || Boolean(gallery.error)}
                onClick={onLoadMore}
              >
                Load more ({gallery.filteredCount - gallery.items.length}{' '}
                remaining)
              </Button>
            </div>
          )}
        </>
      )}

      <Dialog open={filtersOpen} onOpenChange={setFiltersOpen}>
        <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col overflow-hidden sm:max-w-3xl">
          <DialogHeader className="shrink-0">
            <DialogTitle>Filter gallery</DialogTitle>
            <DialogDescription>
              Filter by creation date and metadata axes. Options within an axis
              match any selected value; axes and date bounds narrow results
              together.
            </DialogDescription>
          </DialogHeader>

          <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto overscroll-contain">
            <fieldset className="grid min-w-0 grid-cols-1 gap-2.5">
              <legend className="text-xs leading-6 font-medium text-foreground">
                Creation date
              </legend>
              <div className="flex flex-wrap items-center gap-1.5">
                {DATE_PRESETS.map((preset) => {
                  const isSelected = datePreset === preset.value
                  return (
                    <Button
                      key={preset.value}
                      type="button"
                      size="xs"
                      variant={isSelected ? 'default' : 'outline'}
                      aria-pressed={isSelected}
                      onClick={() => onDatePresetChange(preset.value)}
                    >
                      {preset.label}
                    </Button>
                  )
                })}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="gallery-date-from">From</Label>
                  <Input
                    id="gallery-date-from"
                    type="date"
                    value={dateFrom}
                    onChange={(e) => onDateFromChange(e.target.value)}
                    className="bg-background dark:bg-input/30"
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="gallery-date-to">To</Label>
                  <Input
                    id="gallery-date-to"
                    type="date"
                    value={dateTo}
                    onChange={(e) => onDateToChange(e.target.value)}
                    className="bg-background dark:bg-input/30"
                  />
                </div>
              </div>
              {dateRangeInverted && (
                <p
                  role="alert"
                  className="text-xs font-medium text-destructive"
                >
                  Start date must be on or before end date.
                </p>
              )}
            </fieldset>

            <Separator />

            <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-3">
              <MultiSelectList
                label="Base Model"
                options={gallery.facets.models}
                selected={selectedModels}
                onChange={onModelsChange}
                emptyMessage="No models indexed"
              />
              <MultiSelectList
                label="Sampler"
                options={gallery.facets.samplers}
                selected={selectedSamplers}
                onChange={onSamplersChange}
                emptyMessage="No samplers indexed"
              />
              <MultiSelectList
                label="Scheduler"
                options={gallery.facets.schedulers}
                selected={selectedSchedulers}
                onChange={onSchedulersChange}
                emptyMessage="No schedulers indexed"
              />
            </div>
          </div>

          <DialogFooter className="shrink-0 items-center sm:justify-between">
            <span className="text-xs text-muted-foreground tabular-nums">
              Showing {gallery.filteredCount} of {gallery.totalCount}{' '}
              {gallery.totalCount === 1 ? 'image' : 'images'}
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={activeFacetCount === 0}
                onClick={onClearModalFilters}
              >
                Clear all
              </Button>
              <Button type="button" onClick={() => setFiltersOpen(false)}>
                Done
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
