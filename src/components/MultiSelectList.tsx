import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

export type MultiSelectListProps = {
  label: string
  options: string[]
  selected: string[]
  onChange: (next: string[]) => void
  emptyMessage?: string
}

/**
 * Shared multi-select checkbox list used for Builder batch axes and Gallery
 * facet filters. Preserves any selected values missing from `options` with an
 * `Unavailable` badge.
 */
export function MultiSelectList({
  label,
  options,
  selected,
  onChange,
  emptyMessage = 'No options available',
}: MultiSelectListProps) {
  function toggle(item: string) {
    onChange(
      selected.includes(item)
        ? selected.filter((v) => v !== item)
        : [...selected, item],
    )
  }

  const combined = [
    ...options,
    ...selected.filter((item) => !options.includes(item)),
  ]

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
        {combined.length === 0 ? (
          <p className="px-1.5 py-2 text-xs text-muted-foreground">
            {emptyMessage}
          </p>
        ) : (
          combined.map((opt) => {
            const isUnavailable = !options.includes(opt)
            return (
              <div
                key={opt}
                className="flex min-w-0 items-center gap-2 rounded-md px-1.5 py-1 transition-colors hover:bg-muted/60"
              >
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-sm">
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
                {isUnavailable && (
                  <Badge variant="secondary" className="shrink-0 text-[10px]">
                    Unavailable
                  </Badge>
                )}
              </div>
            )
          })
        )}
      </div>
    </fieldset>
  )
}
