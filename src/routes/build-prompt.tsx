import { useCallback, useEffect, useRef, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import {
  AlertCircleIcon,
  EyeIcon,
  ImagesIcon,
  LayoutGridIcon,
  SlidersHorizontalIcon,
} from 'lucide-react'

import { AppShell } from '@/components/AppShell'
import { GalleryPane } from '@/components/GalleryPane'
import { ImagePreviewPane } from '@/components/ImagePreviewPane'
import PromptForm from '@/components/PromptForm'
import { PaneTabBar } from '@/components/pane-tabs'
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
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { WorkspacePanes } from '@/components/workspace-panes'
import {
  getDatePresetRange,
  parseLocalDateEndMs,
  parseLocalDateStartMs,
} from '@/lib/date-range'
import { expandBatch, extractDefaults } from '@/lib/prompt-utils'
import {
  checkPromptStatusFn,
  getComfyDetailsFn,
  submitPromptFn,
} from '@/server/comfy'
import { getGalleryFn, rescanGalleryFn } from '@/server/gallery'
import { ANIMA_BASIC_BINDINGS } from '@/types'
import type {
  AnimaFormValues,
  AnimaOverrides,
  BatchJob,
  GalleryAsset,
  GalleryDatePreset,
  GalleryListResult,
  GallerySort,
} from '@/types'
import template from '../workflows/anima-base-template.json'

const GALLERY_PAGE_SIZE = 60

const defaults = extractDefaults(
  template,
  ANIMA_BASIC_BINDINGS,
) as AnimaFormValues

type BuilderSnapshot = {
  form: AnimaFormValues
  selectedModels: string[]
  selectedSamplers: string[]
  selectedSchedulers: string[]
  sourceAssetId: string | null
  sourceFilename: string | null
}

function makeDefaultSnapshot(): BuilderSnapshot {
  return {
    form: { ...defaults },
    selectedModels: [defaults.model],
    selectedSamplers: [defaults.sampler],
    selectedSchedulers: [defaults.scheduler],
    sourceAssetId: null,
    sourceFilename: null,
  }
}

function assetToSnapshot(asset: GalleryAsset): BuilderSnapshot {
  const nextForm: AnimaFormValues = {
    model: asset.model ?? defaults.model,
    sampler: asset.sampler ?? defaults.sampler,
    scheduler: asset.scheduler ?? defaults.scheduler,
    steps: asset.steps ?? defaults.steps,
    cfg: asset.cfg ?? defaults.cfg,
    seed: asset.seed ?? defaults.seed,
    batch: asset.batch ?? defaults.batch,
    width: asset.width ?? defaults.width,
    height: asset.height ?? defaults.height,
    positive: asset.positive ?? defaults.positive,
    negative: asset.negative ?? defaults.negative,
    immichTags: asset.immichTags ?? defaults.immichTags,
    outputDir: asset.outputDir ?? defaults.outputDir,
    fileName: asset.fileName ?? defaults.fileName,
  }
  return {
    form: nextForm,
    selectedModels: [nextForm.model],
    selectedSamplers: [nextForm.sampler],
    selectedSchedulers: [nextForm.scheduler],
    sourceAssetId: asset.id,
    sourceFilename: asset.filename,
  }
}

function snapshotsEqual(
  current: Pick<
    BuilderSnapshot,
    'form' | 'selectedModels' | 'selectedSamplers' | 'selectedSchedulers'
  >,
  baseline: Pick<
    BuilderSnapshot,
    'form' | 'selectedModels' | 'selectedSamplers' | 'selectedSchedulers'
  >,
): boolean {
  for (const key of Object.keys(defaults) as (keyof AnimaFormValues)[]) {
    if (current.form[key] !== baseline.form[key]) return false
  }
  const sameArray = (a: string[], b: string[]) =>
    a.length === b.length && a.every((item, idx) => item === b[idx])
  return (
    sameArray(current.selectedModels, baseline.selectedModels) &&
    sameArray(current.selectedSamplers, baseline.selectedSamplers) &&
    sameArray(current.selectedSchedulers, baseline.selectedSchedulers)
  )
}

export const Route = createFileRoute('/build-prompt')({
  loader: async () => {
    const [comfy, initialGallery] = await Promise.all([
      getComfyDetailsFn(),
      getGalleryFn({ data: { limit: GALLERY_PAGE_SIZE, offset: 0 } }).catch(
        (err): GalleryListResult => ({
          configured: true,
          totalCount: 0,
          filteredCount: 0,
          items: [],
          facets: { models: [], samplers: [], schedulers: [] },
          error:
            err instanceof Error
              ? err.message
              : 'Unable to load gallery index.',
        }),
      ),
    ])
    return { ...comfy, initialGallery }
  },
  component: RouteComponent,
})

/**
 * Unified two-pane Anima workspace:
 * - Center (primary): Gallery with multi-facet filtering & metadata inspection
 * - Right (secondary): Attached Preview, Prompt, and Jobs tabs
 */
function RouteComponent() {
  const { baseUrl, initialGallery, ...options } = Route.useLoaderData()

  const [baseline, setBaseline] = useState<BuilderSnapshot>(makeDefaultSnapshot)
  const [form, setForm] = useState<AnimaFormValues>(defaults)
  const [selectedModels, setSelectedModels] = useState<string[]>([
    defaults.model,
  ])
  const [selectedSamplers, setSelectedSamplers] = useState<string[]>([
    defaults.sampler,
  ])
  const [selectedSchedulers, setSelectedSchedulers] = useState<string[]>([
    defaults.scheduler,
  ])
  const [sourceAssetId, setSourceAssetId] = useState<string | null>(null)
  const [sourceFilename, setSourceFilename] = useState<string | null>(null)

  const [rightTab, setRightTab] = useState<'preview' | 'prompt' | 'jobs'>(
    'preview',
  )
  const [narrowPane, setNarrowPane] = useState<'primary' | 'secondary'>(
    'primary',
  )
  const [jobs, setJobs] = useState<BatchJob[]>([])
  const [status, setStatus] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Gallery state
  const [gallery, setGallery] = useState<GalleryListResult>(initialGallery)
  const [gallerySearch, setGallerySearch] = useState('')
  const [galleryModels, setGalleryModels] = useState<string[]>([])
  const [gallerySamplers, setGallerySamplers] = useState<string[]>([])
  const [gallerySchedulers, setGallerySchedulers] = useState<string[]>([])
  const [galleryDatePreset, setGalleryDatePreset] =
    useState<GalleryDatePreset>('any')
  const [galleryDateFrom, setGalleryDateFrom] = useState('')
  const [galleryDateTo, setGalleryDateTo] = useState('')
  const [gallerySort, setGallerySort] = useState<GallerySort>('newest')
  const [galleryLoading, setGalleryLoading] = useState(false)
  const [selectedAsset, setSelectedAsset] = useState<GalleryAsset | null>(null)
  const [incompatibleNotice, setIncompatibleNotice] = useState<{
    filename: string
    reason: string
  } | null>(null)
  const [pendingOverwriteAsset, setPendingOverwriteAsset] =
    useState<GalleryAsset | null>(null)

  const galleryRequestSeq = useRef(0)
  const isInitialFilterEffect = useRef(true)

  const isDirty = !snapshotsEqual(
    { form, selectedModels, selectedSamplers, selectedSchedulers },
    baseline,
  )

  const fetchGallery = useCallback(
    async (opts: {
      search?: string
      models?: string[]
      samplers?: string[]
      schedulers?: string[]
      createdFromMs?: number
      createdToMs?: number
      sort?: GallerySort
      offset?: number
      append?: boolean
      rescan?: boolean
    }) => {
      const seq = ++galleryRequestSeq.current
      setGalleryLoading(true)
      try {
        let effectiveDateFrom = galleryDateFrom
        let effectiveDateTo = galleryDateTo
        if (
          galleryDatePreset === 'today' ||
          galleryDatePreset === '7d' ||
          galleryDatePreset === '30d'
        ) {
          const freshRange = getDatePresetRange(galleryDatePreset)
          effectiveDateFrom = freshRange.from
          effectiveDateTo = freshRange.to
          if (freshRange.from !== galleryDateFrom) {
            setGalleryDateFrom(freshRange.from)
          }
          if (freshRange.to !== galleryDateTo) {
            setGalleryDateTo(freshRange.to)
          }
        }
        const query = {
          search: opts.search ?? gallerySearch,
          models: opts.models ?? galleryModels,
          samplers: opts.samplers ?? gallerySamplers,
          schedulers: opts.schedulers ?? gallerySchedulers,
          createdFromMs:
            opts.createdFromMs ?? parseLocalDateStartMs(effectiveDateFrom),
          createdToMs:
            opts.createdToMs ?? parseLocalDateEndMs(effectiveDateTo),
          sort: opts.sort ?? gallerySort,
          limit: GALLERY_PAGE_SIZE,
          offset: opts.offset ?? 0,
        }
        const next = opts.rescan
          ? await rescanGalleryFn({ data: query })
          : await getGalleryFn({ data: query })
        if (seq !== galleryRequestSeq.current) return
        setGallery((prev) =>
          opts.append
            ? { ...next, items: [...prev.items, ...next.items] }
            : next,
        )
        setSelectedAsset((prev) => {
          if (!prev) return null
          const updated = next.items.find((item) => item.id === prev.id)
          return updated ?? prev
        })
      } catch (err) {
        if (seq !== galleryRequestSeq.current) return
        setGallery((prev) => ({
          ...prev,
          error:
            err instanceof Error ? err.message : 'Unable to refresh gallery.',
        }))
      } finally {
        if (seq === galleryRequestSeq.current) {
          setGalleryLoading(false)
        }
      }
    },
    [
      galleryModels,
      gallerySamplers,
      gallerySchedulers,
      galleryDatePreset,
      galleryDateFrom,
      galleryDateTo,
      gallerySearch,
      gallerySort,
    ],
  )

  useEffect(() => {
    if (isInitialFilterEffect.current) {
      isInitialFilterEffect.current = false
      return
    }
    if (!gallery.configured) return
    void fetchGallery({ offset: 0, append: false })
  }, [
    gallery.configured,
    gallerySearch,
    galleryModels,
    gallerySamplers,
    gallerySchedulers,
    galleryDateFrom,
    galleryDateTo,
    gallerySort,
    fetchGallery,
  ])

  function applySnapshot(snap: BuilderSnapshot) {
    setBaseline(snap)
    setForm(snap.form)
    setSelectedModels(snap.selectedModels)
    setSelectedSamplers(snap.selectedSamplers)
    setSelectedSchedulers(snap.selectedSchedulers)
    setSourceAssetId(snap.sourceAssetId)
    setSourceFilename(snap.sourceFilename)
  }

  function updateField<TField extends keyof AnimaFormValues>(
    key: TField,
    value: AnimaFormValues[TField],
  ) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  function resetDefaults() {
    setIncompatibleNotice(null)
    applySnapshot(makeDefaultSnapshot())
  }

  function loadAssetIntoPrompt(asset: GalleryAsset) {
    if (!asset.isAnimaCompatible) {
      setIncompatibleNotice({
        filename: asset.filename,
        reason:
          asset.incompatibleReason ??
          'This image cannot be loaded into the Anima Prompt Builder.',
      })
      setRightTab('prompt')
      return
    }
    if (isDirty) {
      setPendingOverwriteAsset(asset)
      return
    }
    setIncompatibleNotice(null)
    applySnapshot(assetToSnapshot(asset))
    setRightTab('prompt')
  }

  function handleSelectGalleryAsset(asset: GalleryAsset) {
    setSelectedAsset(asset)
    setNarrowPane('secondary')
    if (rightTab === 'prompt') {
      loadAssetIntoPrompt(asset)
    }
  }

  function confirmOverwriteFromGallery() {
    if (!pendingOverwriteAsset) return
    setSelectedAsset(pendingOverwriteAsset)
    setIncompatibleNotice(null)
    applySnapshot(assetToSnapshot(pendingOverwriteAsset))
    setPendingOverwriteAsset(null)
    setRightTab('prompt')
  }

  function handleDatePresetChange(
    preset: Exclude<GalleryDatePreset, 'custom'>,
  ) {
    const range = getDatePresetRange(preset)
    setGalleryDatePreset(preset)
    setGalleryDateFrom(range.from)
    setGalleryDateTo(range.to)
  }

  function handleDateFromChange(next: string) {
    setGalleryDateFrom(next)
    setGalleryDatePreset(next || galleryDateTo ? 'custom' : 'any')
  }

  function handleDateToChange(next: string) {
    setGalleryDateTo(next)
    setGalleryDatePreset(galleryDateFrom || next ? 'custom' : 'any')
  }

  function clearModalFilters() {
    setGalleryModels([])
    setGallerySamplers([])
    setGallerySchedulers([])
    setGalleryDatePreset('any')
    setGalleryDateFrom('')
    setGalleryDateTo('')
  }

  function clearGalleryFilters() {
    setGallerySearch('')
    clearModalFilters()
  }

  const overrides: AnimaOverrides = Object.fromEntries(
    (Object.keys(form) as (keyof AnimaFormValues)[])
      .filter((k) => sourceAssetId !== null || form[k] !== defaults[k])
      .map((k) => [k, form[k]]),
  )

  const hasAllAxes =
    selectedModels.length > 0 &&
    selectedSamplers.length > 0 &&
    selectedSchedulers.length > 0

  const runs = hasAllAxes
    ? expandBatch(overrides, {
        // Group jobs by model instead of alternating models between jobs.
        model: selectedModels,
        sampler: selectedSamplers,
        scheduler: selectedSchedulers,
      })
    : []

  async function handleQueue(batchRuns: AnimaOverrides[]) {
    setJobs([])
    setSubmitting(true)
    setRightTab('jobs')
    setStatus(
      `Queuing ${batchRuns.length} job${batchRuns.length === 1 ? '' : 's'}…`,
    )
    try {
      const queued: BatchJob[] = []
      for (const run of batchRuns) {
        const { prompt_id } = await submitPromptFn({ data: run })
        queued.push({
          promptId: prompt_id,
          overrides: run,
          state: 'pending',
          images: [],
        })
        setJobs([...queued])
      }
      setStatus(`Queued ${queued.length} job${queued.length === 1 ? '' : 's'}`)
    } catch (err) {
      setStatus(`Error: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setSubmitting(false)
    }
  }

  function handleQueueClick() {
    if (runs.length === 0) return
    void handleQueue(runs)
  }

  const pendingKey = jobs
    .filter((j) => j.state === 'pending')
    .map((j) => j.promptId)
    .join(',')

  useEffect(() => {
    if (!pendingKey) return
    let cancelled = false
    const pendingIds = pendingKey.split(',')

    const interval = setInterval(async () => {
      try {
        const checks = await Promise.all(
          pendingIds.map(async (id) => ({
            id,
            result: await checkPromptStatusFn({ data: id }),
          })),
        )
        if (cancelled) return

        const updates = new Map(
          checks
            .filter(({ result }) => result.state !== 'pending')
            .map(({ id, result }) => [id, result]),
        )
        if (updates.size === 0) return

        setJobs((prev) =>
          prev.map((job) => {
            const hit = updates.get(job.promptId)
            return hit ? { ...job, state: hit.state, images: hit.images } : job
          }),
        )
      } catch (err) {
        if (!cancelled) {
          setStatus(
            `Poll error: ${err instanceof Error ? err.message : String(err)}`,
          )
          clearInterval(interval)
        }
      }
    }, 1500)

    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [pendingKey])

  const doneCount = jobs.filter((j) => j.state === 'done').length
  const prevDoneCountRef = useRef(0)

  useEffect(() => {
    if (doneCount > prevDoneCountRef.current && gallery.configured) {
      void fetchGallery({ offset: 0, append: false, rescan: true })
    }
    prevDoneCountRef.current = doneCount
  }, [doneCount, gallery.configured, fetchGallery])

  const isErrorStatus =
    status?.startsWith('Error:') || status?.startsWith('Poll error:')

  const statusAlert = status ? (
    <Alert
      role={isErrorStatus ? 'alert' : 'status'}
      aria-live={isErrorStatus ? 'assertive' : 'polite'}
      variant={isErrorStatus ? 'destructive' : 'default'}
    >
      {isErrorStatus && <AlertCircleIcon aria-hidden="true" />}
      <AlertDescription>{status}</AlertDescription>
    </Alert>
  ) : null

  return (
    <AppShell
      fillViewport
      sidebarSummary={
        <div className="grid gap-2 px-2 text-xs">
          <p className="font-medium text-muted-foreground">Workspace status</p>
          <dl className="grid gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted-foreground">Workflow</dt>
              <dd className="font-medium text-foreground">Anima</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted-foreground">Gallery</dt>
              <dd className="font-mono text-foreground tabular-nums">
                {gallery.configured
                  ? `${gallery.filteredCount} / ${gallery.totalCount}`
                  : 'Unconfigured'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted-foreground">Planned jobs</dt>
              <dd>
                <Badge variant="secondary" className="tabular-nums">
                  {runs.length}
                </Badge>
              </dd>
            </div>
            {jobs.length > 0 && (
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">Results</dt>
                <dd className="font-mono text-foreground tabular-nums">
                  {doneCount} / {jobs.length}
                </dd>
              </div>
            )}
          </dl>
        </div>
      }
    >
      <h1 className="sr-only">Anima Prompt Builder</h1>
      <form
        onSubmit={(e) => e.preventDefault()}
        className="flex h-full min-h-0 flex-1 flex-col"
      >
        {statusAlert && (
          <div className="shrink-0 border-b border-border bg-background px-[var(--uif-content-gutter)] py-2.5">
            {statusAlert}
          </div>
        )}
        <WorkspacePanes
          defaultSplit={[52, 48]}
          minSizes={[320, 340]}
          narrowView={narrowPane}
          onNarrowViewChange={setNarrowPane}
          primary={{
            label: 'Gallery',
            content: ({ action, isLeadingEdge }) => (
              <Tabs
                defaultValue="gallery"
                className="flex h-full min-h-0 flex-1 flex-col gap-0"
              >
                <PaneTabBar leadingInset={isLeadingEdge} actions={action}>
                  <TabsList variant="attached" aria-label="Gallery pane">
                    <TabsTrigger value="gallery">
                      <LayoutGridIcon aria-hidden="true" />
                      Gallery
                      {gallery.configured && (
                        <span className="ml-1 rounded-full bg-primary/12 px-1.5 text-[11px] font-medium text-[color:var(--accent-ink,var(--primary))] tabular-nums">
                          {gallery.filteredCount}
                        </span>
                      )}
                    </TabsTrigger>
                  </TabsList>
                </PaneTabBar>
                <TabsContent
                  value="gallery"
                  className="@container/gallery min-h-0 flex-1 overflow-y-auto overscroll-contain px-[var(--uif-content-gutter)] py-5"
                >
                  <GalleryPane
                    gallery={gallery}
                    search={gallerySearch}
                    selectedModels={galleryModels}
                    selectedSamplers={gallerySamplers}
                    selectedSchedulers={gallerySchedulers}
                    datePreset={galleryDatePreset}
                    dateFrom={galleryDateFrom}
                    dateTo={galleryDateTo}
                    sort={gallerySort}
                    loading={galleryLoading}
                    selectedAssetId={selectedAsset?.id ?? null}
                    onSearchChange={setGallerySearch}
                    onModelsChange={setGalleryModels}
                    onSamplersChange={setGallerySamplers}
                    onSchedulersChange={setGallerySchedulers}
                    onDatePresetChange={handleDatePresetChange}
                    onDateFromChange={handleDateFromChange}
                    onDateToChange={handleDateToChange}
                    onSortChange={setGallerySort}
                    onClearFilters={clearGalleryFilters}
                    onClearModalFilters={clearModalFilters}
                    onRescan={() =>
                      void fetchGallery({
                        offset: 0,
                        append: false,
                        rescan: true,
                      })
                    }
                    onLoadMore={() =>
                      void fetchGallery({
                        offset: gallery.items.length,
                        append: true,
                      })
                    }
                    onSelectAsset={handleSelectGalleryAsset}
                  />
                </TabsContent>
              </Tabs>
            ),
          }}
          secondary={{
            label: 'Prompt Builder',
            content: ({ action, isLeadingEdge }) => (
              <Tabs
                value={rightTab}
                onValueChange={(value) => {
                  if (
                    value === 'preview' ||
                    value === 'prompt' ||
                    value === 'jobs'
                  ) {
                    setRightTab(value)
                  }
                }}
                className="flex h-full min-h-0 flex-1 flex-col gap-0"
              >
                <PaneTabBar leadingInset={isLeadingEdge} actions={action}>
                  <TabsList
                    variant="attached"
                    aria-label="Preview, Prompt, and Jobs pane"
                  >
                    <TabsTrigger value="preview">
                      <EyeIcon aria-hidden="true" />
                      Preview
                    </TabsTrigger>
                    <TabsTrigger value="prompt">
                      <SlidersHorizontalIcon aria-hidden="true" />
                      Prompt
                    </TabsTrigger>
                    <TabsTrigger value="jobs">
                      <ImagesIcon aria-hidden="true" />
                      Jobs
                      <span className="ml-1 rounded-full bg-primary/12 px-1.5 text-[11px] font-medium text-[color:var(--accent-ink,var(--primary))] tabular-nums">
                        {jobs.length > 0
                          ? `${doneCount}/${jobs.length}`
                          : runs.length}
                      </span>
                    </TabsTrigger>
                  </TabsList>
                </PaneTabBar>
                <TabsContent
                  value="preview"
                  className="@container/preview min-h-0 min-w-0 flex-1 overflow-hidden px-[var(--uif-inspector-gutter)] py-4"
                >
                  <ImagePreviewPane
                    asset={selectedAsset}
                    isLoadedInPrompt={
                      selectedAsset !== null &&
                      sourceAssetId === selectedAsset.id
                    }
                    onLoadIntoPrompt={loadAssetIntoPrompt}
                  />
                </TabsContent>
                <TabsContent
                  value="prompt"
                  className="@container/builder min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-[var(--uif-inspector-gutter)] py-5"
                >
                  <PromptForm
                    form={form}
                    options={options}
                    selectedModels={selectedModels}
                    selectedSamplers={selectedSamplers}
                    selectedSchedulers={selectedSchedulers}
                    runCount={runs.length}
                    submitting={submitting}
                    loadedFromFilename={sourceFilename}
                    incompatibleNotice={incompatibleNotice}
                    onDismissIncompatibleNotice={() =>
                      setIncompatibleNotice(null)
                    }
                    onUpdateField={updateField}
                    onModelsChange={setSelectedModels}
                    onSamplersChange={setSelectedSamplers}
                    onSchedulersChange={setSelectedSchedulers}
                    onQueue={handleQueueClick}
                    onReset={resetDefaults}
                  />
                </TabsContent>
                <TabsContent
                  value="jobs"
                  className="@container/results min-h-0 flex-1 overflow-y-auto overscroll-contain px-[var(--uif-inspector-gutter)] py-5"
                >
                  <div className="grid gap-5">
                    {jobs.length > 0 && (
                      <section className="grid gap-3">
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="text-sm font-semibold">
                            Batch results
                          </h2>
                          <p className="text-xs font-medium text-muted-foreground tabular-nums">
                            Completed {doneCount} / {jobs.length}
                          </p>
                        </div>

                        <div className="grid grid-cols-1 gap-3 @sm/results:grid-cols-2">
                          {jobs.map((job) => (
                            <div
                              key={job.promptId}
                              className="space-y-2 rounded-xl bg-card p-3.5 text-card-foreground"
                            >
                              <div className="truncate font-mono text-xs font-medium">
                                {job.overrides.model ?? defaults.model}
                              </div>
                              <div className="truncate font-mono text-xs text-muted-foreground">
                                {job.overrides.sampler ?? defaults.sampler}
                                {' / '}
                                {job.overrides.scheduler ?? defaults.scheduler}
                              </div>

                              {job.state === 'pending' && (
                                <div className="text-xs text-muted-foreground">
                                  Generating…
                                </div>
                              )}
                              {job.state === 'error' && (
                                <div className="text-xs font-medium text-destructive">
                                  Execution error
                                </div>
                              )}

                              {job.images.map((img) => {
                                const params = new URLSearchParams({
                                  filename: img.filename,
                                  subfolder: img.subfolder,
                                  type: img.type,
                                })
                                return (
                                  <img
                                    key={`${img.subfolder}/${img.filename}`}
                                    src={new URL(
                                      `/view?${params}`,
                                      baseUrl,
                                    ).toString()}
                                    alt={img.filename}
                                    className="max-w-full rounded-lg border border-border"
                                  />
                                )
                              })}
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                    {jobs.length > 0 && <Separator />}

                    <section className="grid gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-heading text-sm font-semibold text-foreground">
                          Batch preview
                        </h2>
                        <Badge variant="secondary" className="tabular-nums">
                          {runs.length} {runs.length === 1 ? 'job' : 'jobs'}
                        </Badge>
                      </div>
                      <pre className="max-h-96 overflow-auto rounded-lg bg-card p-3 font-mono text-xs text-foreground">
                        {JSON.stringify(runs, null, 2)}
                      </pre>
                    </section>
                  </div>
                </TabsContent>
              </Tabs>
            ),
          }}
        />
      </form>

      <Dialog
        open={pendingOverwriteAsset !== null}
        onOpenChange={(open) => {
          if (!open) setPendingOverwriteAsset(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Replace unsaved Builder edits?</DialogTitle>
            <DialogDescription>
              You have unsaved changes in the Prompt Builder. Loading{' '}
              <span className="font-mono text-foreground [overflow-wrap:anywhere]">
                {pendingOverwriteAsset?.filename}
              </span>{' '}
              will replace your current form values without queueing a job.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPendingOverwriteAsset(null)}
            >
              Cancel
            </Button>
            <Button type="button" onClick={confirmOverwriteFromGallery}>
              Replace edits
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  )
}
