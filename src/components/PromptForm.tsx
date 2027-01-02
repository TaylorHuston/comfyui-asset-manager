import { useId } from 'react'
import { AlertCircleIcon, PlayIcon, RotateCcwIcon, XIcon } from 'lucide-react'

import { MultiSelectList } from '@/components/MultiSelectList'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import type { AnimaFormValues } from '@/types'

export type PromptFormProps = {
  form: AnimaFormValues
  options: { models: string[]; samplers: string[]; schedulers: string[] }
  selectedModels: string[]
  selectedSamplers: string[]
  selectedSchedulers: string[]
  runCount: number
  submitting: boolean
  loadedFromFilename?: string | null
  incompatibleNotice?: { filename: string; reason: string } | null
  onDismissIncompatibleNotice?: () => void
  onUpdateField: <TField extends keyof AnimaFormValues>(
    key: TField,
    value: AnimaFormValues[TField],
  ) => void
  onModelsChange: (next: string[]) => void
  onSamplersChange: (next: string[]) => void
  onSchedulersChange: (next: string[]) => void
  onQueue: () => void
  onReset: () => void
}

/**
 * Controlled Anima prompt and batch-axis editor designed to live inside a
 * resizable workspace pane without losing edits when panes maximize or switch.
 */
export default function PromptForm({
  form,
  options: { models, samplers, schedulers },
  selectedModels,
  selectedSamplers,
  selectedSchedulers,
  runCount,
  submitting,
  loadedFromFilename,
  incompatibleNotice,
  onDismissIncompatibleNotice,
  onUpdateField,
  onModelsChange,
  onSamplersChange,
  onSchedulersChange,
  onQueue,
  onReset,
}: PromptFormProps) {
  const id = useId()
  const unavailableModels = selectedModels.filter((m) => !models.includes(m))
  const unavailableSamplers = selectedSamplers.filter(
    (s) => !samplers.includes(s),
  )
  const unavailableSchedulers = selectedSchedulers.filter(
    (s) => !schedulers.includes(s),
  )
  const unavailableItems = [
    ...unavailableModels.map((v) => `model "${v}"`),
    ...unavailableSamplers.map((v) => `sampler "${v}"`),
    ...unavailableSchedulers.map((v) => `scheduler "${v}"`),
  ]

  return (
    <div className="grid min-w-0 grid-cols-1 gap-5">
      <div className="flex flex-wrap items-center gap-2.5">
        <Button
          type="button"
          size="comfortable"
          disabled={submitting || runCount === 0}
          onClick={(e) => {
            if (e.currentTarget.form && !e.currentTarget.form.reportValidity()) {
              return
            }
            onQueue()
          }}
        >
          <PlayIcon data-icon="inline-start" aria-hidden="true" />
          {submitting
            ? 'Queuing…'
            : `Queue ${runCount} job${runCount === 1 ? '' : 's'}`}
        </Button>

        <Button
          type="button"
          variant="outline"
          size="comfortable"
          onClick={onReset}
        >
          <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
          Reset defaults
        </Button>
      </div>

      {incompatibleNotice && (
        <Alert role="status">
          <AlertCircleIcon aria-hidden="true" />
          <AlertDescription className="flex min-w-0 items-start justify-between gap-2">
            <span className="min-w-0 [overflow-wrap:anywhere]">
              <span className="font-mono font-medium text-foreground">
                {incompatibleNotice.filename}
              </span>
              : {incompatibleNotice.reason} Prompt Builder values were left
              unchanged.
            </span>
            {onDismissIncompatibleNotice && (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label="Dismiss notice"
                onClick={onDismissIncompatibleNotice}
                className="shrink-0"
              >
                <XIcon aria-hidden="true" />
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}

      {loadedFromFilename && (
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-lg bg-card px-3 py-2 text-xs text-muted-foreground">
          <span className="min-w-0 flex-1 truncate" title={loadedFromFilename}>
            Loaded from{' '}
            <span className="font-mono font-medium text-foreground">
              {loadedFromFilename}
            </span>
          </span>
          <Badge variant="secondary" className="shrink-0">
            Loaded in Builder
          </Badge>
        </div>
      )}

      {unavailableItems.length > 0 && (
        <Alert variant="destructive" role="status">
          <AlertCircleIcon aria-hidden="true" />
          <AlertDescription className="min-w-0 [overflow-wrap:anywhere]">
            Loaded image references options not currently advertised by ComfyUI:{' '}
            {unavailableItems.join(', ')}.
          </AlertDescription>
        </Alert>
      )}

      <section className="grid min-w-0 grid-cols-1 gap-4">
        <h2 className="font-heading text-sm font-semibold text-foreground">
          Generation parameters
        </h2>
        <div className="grid grid-cols-2 gap-4 @lg/builder:grid-cols-5">
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-seed`}>Seed</Label>
            <Input
              id={`${id}-seed`}
              type="number"
              value={form.seed}
              onChange={(e) => onUpdateField('seed', Number(e.target.value))}
              className="bg-background font-mono tabular-nums dark:bg-input/30"
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-steps`}>Steps</Label>
            <Input
              id={`${id}-steps`}
              type="number"
              value={form.steps}
              onChange={(e) => onUpdateField('steps', Number(e.target.value))}
              className="bg-background font-mono tabular-nums dark:bg-input/30"
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-cfg`}>CFG</Label>
            <Input
              id={`${id}-cfg`}
              type="number"
              step="0.5"
              value={form.cfg}
              onChange={(e) => onUpdateField('cfg', Number(e.target.value))}
              className="bg-background font-mono tabular-nums dark:bg-input/30"
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-width`}>Width</Label>
            <Input
              id={`${id}-width`}
              type="number"
              step="1"
              value={form.width}
              onChange={(e) => onUpdateField('width', Number(e.target.value))}
              className="bg-background font-mono tabular-nums dark:bg-input/30"
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-height`}>Height</Label>
            <Input
              id={`${id}-height`}
              type="number"
              step="1"
              value={form.height}
              onChange={(e) => onUpdateField('height', Number(e.target.value))}
              className="bg-background font-mono tabular-nums dark:bg-input/30"
            />
          </div>
        </div>
      </section>

      <Separator />

      <section className="grid min-w-0 grid-cols-1 gap-4">
        <h2 className="font-heading text-sm font-semibold text-foreground">
          Prompts &amp; output
        </h2>
        <div className="grid min-w-0 grid-cols-1 gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor={`${id}-fileName`}>File Name</Label>
              <Input
                id={`${id}-fileName`}
                value={form.fileName}
                onChange={(e) => onUpdateField('fileName', e.target.value)}
                className="bg-background dark:bg-input/30"
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor={`${id}-outputDir`}>Output Directory</Label>
              <Input
                id={`${id}-outputDir`}
                value={form.outputDir}
                onChange={(e) => onUpdateField('outputDir', e.target.value)}
                className="bg-background dark:bg-input/30"
              />
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-positive`}>Positive Prompt</Label>
            <Textarea
              id={`${id}-positive`}
              rows={4}
              value={form.positive}
              onChange={(e) => onUpdateField('positive', e.target.value)}
              className="bg-background dark:bg-input/30"
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-negative`}>Negative Prompt</Label>
            <Textarea
              id={`${id}-negative`}
              rows={3}
              value={form.negative}
              onChange={(e) => onUpdateField('negative', e.target.value)}
              className="bg-background dark:bg-input/30"
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-immichTags`}>Immich Tags</Label>
            <Textarea
              id={`${id}-immichTags`}
              rows={2}
              value={form.immichTags}
              onChange={(e) => onUpdateField('immichTags', e.target.value)}
              className="bg-background dark:bg-input/30"
            />
          </div>
        </div>
      </section>

      <Separator />

      <section className="grid min-w-0 grid-cols-1 gap-4">
        <h2 className="font-heading text-sm font-semibold text-foreground">
          Batch axes
        </h2>
        <div className="grid min-w-0 grid-cols-1 gap-4 @xl/builder:grid-cols-3">
          <MultiSelectList
            label="Models"
            options={models}
            selected={selectedModels}
            onChange={onModelsChange}
          />
          <MultiSelectList
            label="Samplers"
            options={samplers}
            selected={selectedSamplers}
            onChange={onSamplersChange}
          />
          <MultiSelectList
            label="Schedulers"
            options={schedulers}
            selected={selectedSchedulers}
            onChange={onSchedulersChange}
          />
        </div>
      </section>
    </div>
  )
}
