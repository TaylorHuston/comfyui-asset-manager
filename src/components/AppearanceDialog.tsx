import type { RefObject } from 'react'
import { MonitorIcon, MoonIcon, SunIcon } from 'lucide-react'

import {
  ACCENT_PRESETS,
  useTheme
  
} from '@/components/theme-provider'
import type {SidebarStyle} from '@/components/theme-provider';
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

const modeOptions = [
  { value: 'light', label: 'Light', icon: SunIcon },
  { value: 'dark', label: 'Dark', icon: MoonIcon },
  { value: 'system', label: 'System', icon: MonitorIcon },
] as const

const sidebarStyleOptions: readonly {
  value: SidebarStyle
  label: string
  description: string
}[] = [
  {
    value: 'neutral',
    label: 'Neutral',
    description: 'Quiet zinc sidebar matching the canvas.',
  },
  {
    value: 'accent',
    label: 'Accent',
    description: 'Deep accent-tinted sidebar with high-contrast text.',
  },
]

export function AppearanceDialog({
  open,
  onOpenChange,
  returnFocus,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  returnFocus?: RefObject<HTMLButtonElement | null>
}) {
  const {
    theme,
    setTheme,
    accent,
    setAccent,
    sidebarStyle,
    setSidebarStyle,
    sidebarActiveBar,
    setSidebarActiveBar,
  } = useTheme()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="overscroll-contain sm:max-w-md"
        finalFocus={returnFocus}
      >
        <DialogHeader>
          <DialogTitle>Appearance</DialogTitle>
          <DialogDescription>
            Adjust color mode, accent preset, and sidebar surface style.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-5">
          <div className="grid gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Color mode
            </span>
            <div
              role="group"
              aria-label="Color mode"
              className="grid grid-cols-3 gap-2"
            >
              {modeOptions.map((option) => {
                const Icon = option.icon
                const active = theme === option.value
                return (
                  <Button
                    key={option.value}
                    type="button"
                    variant={active ? 'default' : 'outline'}
                    aria-pressed={active}
                    onClick={() => setTheme(option.value)}
                  >
                    <Icon data-icon="inline-start" aria-hidden="true" />
                    {option.label}
                  </Button>
                )
              })}
            </div>
          </div>

          <div className="grid gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Accent
            </span>
            <div
              role="group"
              aria-label="Accent color"
              className="flex flex-wrap gap-2"
            >
              {ACCENT_PRESETS.map((preset) => {
                const active = accent === preset.value
                return (
                  <Button
                    key={preset.value}
                    type="button"
                    variant={active ? 'default' : 'outline'}
                    size="sm"
                    aria-pressed={active}
                    onClick={() => setAccent(preset.value)}
                    className="gap-2"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'size-2.5 rounded-full ring-1 ring-black/15 dark:ring-white/25',
                      )}
                      style={{ backgroundColor: preset.swatch }}
                    />
                    {preset.label}
                  </Button>
                )
              })}
            </div>
          </div>

          <div className="grid gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Sidebar style
            </span>
            <div
              role="group"
              aria-label="Sidebar style"
              className="grid grid-cols-2 gap-2"
            >
              {sidebarStyleOptions.map((option) => {
                const active = sidebarStyle === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSidebarStyle(option.value)}
                    className={cn(
                      'grid gap-0.5 rounded-lg border p-3 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      active
                        ? 'border-primary bg-primary/5 text-foreground'
                        : 'border-border bg-card text-muted-foreground hover:text-foreground',
                    )}
                  >
                    <span className="text-sm font-medium text-foreground">
                      {option.label}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {option.description}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-card p-3">
            <div className="grid gap-0.5">
              <span
                id="sidebar-active-bar-label"
                className="text-sm font-medium text-foreground"
              >
                Selected link accent
              </span>
              <span className="text-xs text-muted-foreground">
                Show the left accent bar on the active sidebar link.
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-labelledby="sidebar-active-bar-label"
              aria-checked={sidebarActiveBar}
              onClick={() => setSidebarActiveBar(!sidebarActiveBar)}
              className={cn(
                'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                sidebarActiveBar
                  ? 'border-primary bg-primary dark:border-accent-ink dark:bg-accent-ink'
                  : 'border-input bg-input/70',
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'pointer-events-none block size-4 rounded-full shadow-sm transition-transform',
                  sidebarActiveBar
                    ? 'translate-x-4 bg-primary-foreground dark:bg-zinc-950'
                    : 'translate-x-0.5 bg-background',
                )}
              />
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
