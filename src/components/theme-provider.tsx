import * as React from "react"

export type Theme = "dark" | "light" | "system"
export type ResolvedTheme = "dark" | "light"

export const ACCENT_PRESETS = [
  { value: "blue", label: "Blue", swatch: "oklch(0.488 0.243 264.376)" },
  { value: "violet", label: "Violet", swatch: "oklch(0.491 0.24 292.581)" },
  { value: "emerald", label: "Emerald", swatch: "oklch(0.44 0.135 163)" },
  { value: "rose", label: "Rose", swatch: "oklch(0.49 0.21 15)" },
  { value: "zinc", label: "Neutral", swatch: "oklch(0.45 0.006 285.885)" },
] as const

export type Accent = (typeof ACCENT_PRESETS)[number]["value"]
export type SidebarStyle = "neutral" | "accent"

type ThemeProviderProps = {
  children: React.ReactNode
  defaultTheme?: Theme
  defaultAccent?: Accent
  defaultSidebarStyle?: SidebarStyle
  defaultSidebarActiveBar?: boolean
  storageKey?: string
  disableTransitionOnChange?: boolean
}

type ThemeProviderState = {
  theme: Theme
  resolvedTheme: ResolvedTheme
  setTheme: (theme: Theme) => void
  accent: Accent
  setAccent: (accent: Accent) => void
  sidebarStyle: SidebarStyle
  setSidebarStyle: (style: SidebarStyle) => void
  sidebarActiveBar: boolean
  setSidebarActiveBar: (enabled: boolean) => void
}

const COLOR_SCHEME_QUERY = "(prefers-color-scheme: dark)"
const ACCENT_VALUES: readonly Accent[] = ACCENT_PRESETS.map(
  (preset) => preset.value
)

const ThemeProviderContext = React.createContext<
  ThemeProviderState | undefined
>(undefined)

function normalizeStoredTheme(value: string | null): Theme | null {
  if (value === "auto") return "system"
  if (value === "dark" || value === "light" || value === "system") {
    return value
  }
  return null
}

function isAccent(value: string | null): value is Accent {
  return value !== null && ACCENT_VALUES.includes(value as Accent)
}

function readStorage(key: string): string | null {
  if (typeof window === "undefined") return null
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string) {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Ignore storage write failures in restricted environments.
  }
}

const THEME_COLORS = {
  light: "#ffffff",
  dark: "#09090b",
} as const

function syncThemeColorMeta(resolvedTheme: ResolvedTheme) {
  if (typeof document === "undefined") return
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (!meta) {
    meta = document.createElement("meta")
    meta.name = "theme-color"
    document.head.appendChild(meta)
  }
  meta.content = THEME_COLORS[resolvedTheme]
}

function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "light"
  return window.matchMedia(COLOR_SCHEME_QUERY).matches ? "dark" : "light"
}

function disableTransitionsTemporarily() {
  const style = document.createElement("style")
  style.appendChild(
    document.createTextNode(
      "*,*::before,*::after{-webkit-transition:none!important;transition:none!important}"
    )
  )
  document.head.appendChild(style)

  return () => {
    window.getComputedStyle(document.body)
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        style.remove()
      })
    })
  }
}

export function ThemeProvider({
  children,
  defaultTheme = "system",
  defaultAccent = "blue",
  defaultSidebarStyle = "neutral",
  defaultSidebarActiveBar = true,
  storageKey = "theme",
  disableTransitionOnChange = true,
  ...props
}: ThemeProviderProps) {
  const [theme, setThemeState] = React.useState<Theme>(defaultTheme)
  const [systemTheme, setSystemTheme] = React.useState<ResolvedTheme>("light")
  const resolvedTheme: ResolvedTheme =
    theme === "system" ? systemTheme : theme
  const accentStorageKey = `${storageKey}-accent`
  const [accent, setAccentState] = React.useState<Accent>(defaultAccent)
  const sidebarStyleStorageKey = `${storageKey}-sidebar-style`
  const [sidebarStyle, setSidebarStyleState] =
    React.useState<SidebarStyle>(defaultSidebarStyle)
  const sidebarActiveBarStorageKey = `${storageKey}-sidebar-active-bar`
  const [sidebarActiveBar, setSidebarActiveBarState] = React.useState<boolean>(
    defaultSidebarActiveBar
  )
  const [hydrated, setHydrated] = React.useState(false)

  React.useEffect(() => {
    setSystemTheme(getSystemTheme())
    const storedTheme = normalizeStoredTheme(readStorage(storageKey))
    if (storedTheme) {
      setThemeState(storedTheme)
      if (readStorage(storageKey) === "auto") {
        writeStorage(storageKey, "system")
      }
    }
    const storedAccent = readStorage(accentStorageKey)
    if (isAccent(storedAccent)) {
      setAccentState(storedAccent)
    }
    if (readStorage(sidebarStyleStorageKey) === "accent") {
      setSidebarStyleState("accent")
    }
    const storedActiveBar = readStorage(sidebarActiveBarStorageKey)
    if (storedActiveBar === "off") {
      setSidebarActiveBarState(false)
    } else if (storedActiveBar === "on") {
      setSidebarActiveBarState(true)
    }
    setHydrated(true)
  }, [
    accentStorageKey,
    sidebarActiveBarStorageKey,
    sidebarStyleStorageKey,
    storageKey,
  ])

  const setAccent = React.useCallback(
    (nextAccent: Accent) => {
      writeStorage(accentStorageKey, nextAccent)
      setAccentState(nextAccent)
    },
    [accentStorageKey]
  )

  const setSidebarStyle = React.useCallback(
    (nextStyle: SidebarStyle) => {
      writeStorage(sidebarStyleStorageKey, nextStyle)
      setSidebarStyleState(nextStyle)
    },
    [sidebarStyleStorageKey]
  )

  const setSidebarActiveBar = React.useCallback(
    (enabled: boolean) => {
      writeStorage(sidebarActiveBarStorageKey, enabled ? "on" : "off")
      setSidebarActiveBarState(enabled)
    },
    [sidebarActiveBarStorageKey]
  )

  const setTheme = React.useCallback(
    (nextTheme: Theme) => {
      writeStorage(storageKey, nextTheme)
      setThemeState(nextTheme)
    },
    [storageKey]
  )

  React.useEffect(() => {
    if (!hydrated) return
    const root = document.documentElement
    if (accent === "blue") {
      delete root.dataset.accent
    } else {
      root.dataset.accent = accent
    }
  }, [accent, hydrated])

  React.useEffect(() => {
    if (!hydrated) return
    const root = document.documentElement
    if (sidebarStyle === "neutral") {
      delete root.dataset.sidebarStyle
    } else {
      root.dataset.sidebarStyle = sidebarStyle
    }
  }, [hydrated, sidebarStyle])

  React.useEffect(() => {
    if (!hydrated) return
    const root = document.documentElement
    if (sidebarActiveBar) {
      delete root.dataset.sidebarActiveBar
    } else {
      root.dataset.sidebarActiveBar = "off"
    }
  }, [hydrated, sidebarActiveBar])

  const applyTheme = React.useCallback(
    (nextTheme: Theme) => {
      const root = document.documentElement
      const resolvedTheme =
        nextTheme === "system" ? getSystemTheme() : nextTheme
      const restoreTransitions = disableTransitionOnChange
        ? disableTransitionsTemporarily()
        : null

      root.classList.remove("light", "dark")
      root.classList.add(resolvedTheme)
      root.style.colorScheme = resolvedTheme
      syncThemeColorMeta(resolvedTheme)

      if (restoreTransitions) {
        restoreTransitions()
      }
    },
    [disableTransitionOnChange]
  )

  React.useEffect(() => {
    if (!hydrated) return
    const mediaQuery = window.matchMedia(COLOR_SCHEME_QUERY)
    const handleChange = () => {
      setSystemTheme(getSystemTheme())
    }
    mediaQuery.addEventListener("change", handleChange)
    return () => {
      mediaQuery.removeEventListener("change", handleChange)
    }
  }, [hydrated])

  React.useEffect(() => {
    if (!hydrated) return
    applyTheme(theme)
  }, [applyTheme, hydrated, theme, systemTheme])

  React.useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.storageArea !== window.localStorage) return

      if (event.key === accentStorageKey) {
        setAccentState(
          isAccent(event.newValue) ? event.newValue : defaultAccent
        )
        return
      }

      if (event.key === sidebarStyleStorageKey) {
        setSidebarStyleState(
          event.newValue === "accent" ? "accent" : defaultSidebarStyle
        )
        return
      }

      if (event.key === sidebarActiveBarStorageKey) {
        setSidebarActiveBarState(
          event.newValue === "off"
            ? false
            : event.newValue === "on"
              ? true
              : defaultSidebarActiveBar
        )
        return
      }

      if (event.key !== storageKey) return

      setThemeState(normalizeStoredTheme(event.newValue) ?? defaultTheme)
    }

    window.addEventListener("storage", handleStorageChange)
    return () => {
      window.removeEventListener("storage", handleStorageChange)
    }
  }, [
    accentStorageKey,
    defaultAccent,
    defaultSidebarActiveBar,
    defaultSidebarStyle,
    defaultTheme,
    sidebarActiveBarStorageKey,
    sidebarStyleStorageKey,
    storageKey,
  ])

  const value = React.useMemo(
    () => ({
      theme,
      resolvedTheme,
      setTheme,
      accent,
      setAccent,
      sidebarStyle,
      setSidebarStyle,
      sidebarActiveBar,
      setSidebarActiveBar,
    }),
    [
      theme,
      resolvedTheme,
      setTheme,
      accent,
      setAccent,
      sidebarStyle,
      setSidebarStyle,
      sidebarActiveBar,
      setSidebarActiveBar,
    ]
  )

  return (
    <ThemeProviderContext.Provider {...props} value={value}>
      {children}
    </ThemeProviderContext.Provider>
  )
}

export const useTheme = () => {
  const context = React.useContext(ThemeProviderContext)
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider")
  }
  return context
}
