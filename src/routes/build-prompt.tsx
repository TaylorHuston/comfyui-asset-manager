import { useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import {
  AlertCircleIcon,
  ImagesIcon,
  SlidersHorizontalIcon,
} from 'lucide-react'

import { AppShell } from '@/components/AppShell'
import PromptForm from '@/components/PromptForm'
import { PaneTabBar } from '@/components/pane-tabs'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { WorkspacePanes } from '@/components/workspace-panes'
import { expandBatch, extractDefaults } from '@/lib/prompt-utils'
import {
  checkPromptStatusFn,
  getComfyDetailsFn,
  submitPromptFn,
} from '@/server/comfy'
import { ANIMA_BASIC_BINDINGS } from '@/types'
import type { AnimaFormValues, AnimaOverrides, BatchJob } from '@/types'
import template from '../workflows/anima-base-template.json'

const defaults = extractDefaults(
  template,
  ANIMA_BASIC_BINDINGS,
) as AnimaFormValues

export const Route = createFileRoute('/build-prompt')({
  loader: () => getComfyDetailsFn(),
  component: RouteComponent,
})

/**
 * Render the two-pane Anima workspace (Prompt Builder + Preview & Results)
 * while keeping form state lifted above WorkspacePanes so pane maximize or
 * mobile tab switches never discard unsaved edits.
 */
function RouteComponent() {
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

  const [jobs, setJobs] = useState<BatchJob[]>([])
  const [status, setStatus] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const { baseUrl, ...options } = Route.useLoaderData()

  function updateField<TField extends keyof AnimaFormValues>(
    key: TField,
    value: AnimaFormValues[TField],
  ) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  function resetDefaults() {
    setForm(defaults)
    setSelectedModels([defaults.model])
    setSelectedSamplers([defaults.sampler])
    setSelectedSchedulers([defaults.scheduler])
  }

  const overrides: AnimaOverrides = Object.fromEntries(
    (Object.keys(form) as (keyof AnimaFormValues)[])
      .filter((k) => form[k] !== defaults[k])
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
          <p className="font-medium text-muted-foreground">Current batch</p>
          <dl className="grid gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted-foreground">Workflow</dt>
              <dd className="font-medium text-foreground">Anima</dd>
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
        <WorkspacePanes
          defaultSplit={[54, 46]}
          minSizes={[340, 300]}
          primary={{
            label: 'Prompt Builder',
            content: ({ action, isLeadingEdge, canSplit }) => (
              <Tabs
                defaultValue="builder"
                className="flex h-full min-h-0 flex-1 flex-col gap-0"
              >
                <PaneTabBar leadingInset={isLeadingEdge} actions={action}>
                  <TabsList variant="attached" aria-label="Builder pane">
                    <TabsTrigger value="builder">
                      <SlidersHorizontalIcon aria-hidden="true" />
                      Prompt Builder
                    </TabsTrigger>
                  </TabsList>
                </PaneTabBar>
                <TabsContent
                  value="builder"
                  className="@container/builder min-h-0 flex-1 overflow-y-auto overscroll-contain px-[var(--uif-content-gutter)] py-5"
                >
                  <div className="grid gap-5">
                    {!canSplit && statusAlert}
                    <PromptForm
                      form={form}
                      options={options}
                      selectedModels={selectedModels}
                      selectedSamplers={selectedSamplers}
                      selectedSchedulers={selectedSchedulers}
                      runCount={runs.length}
                      submitting={submitting}
                      onUpdateField={updateField}
                      onModelsChange={setSelectedModels}
                      onSamplersChange={setSelectedSamplers}
                      onSchedulersChange={setSelectedSchedulers}
                      onQueue={handleQueueClick}
                      onReset={resetDefaults}
                    />
                  </div>
                </TabsContent>
              </Tabs>
            ),
          }}
          secondary={{
            label: 'Preview & Results',
            content: ({ action, isLeadingEdge, canSplit }) => (
              <Tabs
                defaultValue="preview"
                className="flex h-full min-h-0 flex-1 flex-col gap-0"
              >
                <PaneTabBar leadingInset={isLeadingEdge} actions={action}>
                  <TabsList
                    variant="attached"
                    aria-label="Preview and results pane"
                  >
                    <TabsTrigger value="preview">
                      <ImagesIcon aria-hidden="true" />
                      Preview &amp; Results
                      <span className="ml-1 rounded-full bg-primary/12 px-1.5 text-[11px] font-medium text-[color:var(--accent-ink,var(--primary))] tabular-nums">
                        {jobs.length > 0 ? `${doneCount}/${jobs.length}` : runs.length}
                      </span>
                    </TabsTrigger>
                  </TabsList>
                </PaneTabBar>
                <TabsContent
                  value="preview"
                  className="@container/results min-h-0 flex-1 overflow-y-auto overscroll-contain px-[var(--uif-inspector-gutter)] py-5"
                >
                  <div className="grid gap-5">
                    {canSplit && statusAlert}

                    {jobs.length > 0 && (
                      <section className="grid gap-3">
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="text-sm font-semibold">Batch results</h2>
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

                    <Card>
                      <CardHeader className="flex flex-row items-center justify-between gap-2">
                        <CardTitle className="text-sm">
                          Batch preview
                        </CardTitle>
                        <Badge variant="secondary" className="tabular-nums">
                          {runs.length} {runs.length === 1 ? 'job' : 'jobs'}
                        </Badge>
                      </CardHeader>
                      <CardContent>
                        <pre className="max-h-96 overflow-auto rounded-lg bg-background p-3 font-mono text-xs text-foreground ring-1 ring-border">
                          {JSON.stringify(runs, null, 2)}
                        </pre>
                      </CardContent>
                    </Card>
                  </div>
                </TabsContent>
              </Tabs>
            ),
          }}
        />
      </form>
    </AppShell>
  )
}
