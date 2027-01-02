import { useId } from 'react'
import { PlayIcon, RotateCcwIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
  onUpdateField,
  onModelsChange,
  onSamplersChange,
  onSchedulersChange,
  onQueue,
  onReset,
}: PromptFormProps) {
  const id = useId()

  return (
    <div className="grid gap-5">
      <Card>
        <CardHeader>
          <CardTitle>Prompts &amp; output</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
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
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Batch axes</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 @xl/builder:grid-cols-3">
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
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Generation parameters</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 @lg/builder:grid-cols-5">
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
        </CardContent>
      </Card>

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
    </div>
  )
}

/**
 * Render checkboxes for one batch axis without owning selection state.
 */
function MultiSelectList({
  label,
  options,
  selected,
  onChange,
}: {
  label: string
  options: string[]
  selected: string[]
  onChange: (next: string[]) => void
}) {
  function toggle(item: string) {
    onChange(
      selected.includes(item)
        ? selected.filter((v) => v !== item)
        : [...selected, item],
    )
  }

  return (
    <fieldset className="relative grid min-w-0 gap-2">
      <legend className="w-full pr-14 text-xs leading-6 font-medium text-foreground">
        {label} ({selected.length} selected)
      </legend>
      <Button
        type="button"
        variant="ghost"
        size="xs"
        onClick={() => onChange([])}
        className="absolute top-0 right-0 text-muted-foreground"
      >
        Clear
      </Button>

      <div className="max-h-56 space-y-1 overflow-y-auto overscroll-contain rounded-lg border border-input/70 bg-background p-2 dark:bg-input/20">
        {options.map((opt) => (
          <label
            key={opt}
            className="flex min-w-0 cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-sm transition-colors hover:bg-muted/60"
          >
            <input
              type="checkbox"
              className="size-4 shrink-0 accent-primary"
              checked={selected.includes(opt)}
              onChange={() => toggle(opt)}
            />
            <span className="truncate" title={opt}>
              {opt}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
