# Changelog

All notable user-facing changes to ComfyUI Asset Manager are documented here.

This project follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.2.0] - 2027-01-02

### Added

- Integrated **Gallery** pane in `/build-prompt` backed by a read-only recursive scan of `COMFYUI_OUTPUT_DIR` and a rebuildable local `node:sqlite` index (`.data/gallery-index.sqlite`), with manual **Refresh**, automatic refresh on batch job completion, `Load more` pagination, and graceful degradation when `COMFYUI_OUTPUT_DIR` is unset or empty.
- Hardened PNG serving route (`GET /api/gallery/$id`) keyed by opaque asset IDs with `realpath` containment checks, single-fd verification/read, `ETag` (`304`) caching, and PNG signature validation.
- Composable **Filters** modal (reusing the shared `MultiSelectList` component) for **Base Model**, **Sampler**, and **Scheduler** (OR within each facet, AND across facets and text search) alongside **Newest/Oldest** sort, live match counts, and one-click **Clear filters**.
- Click-to-load from pure image-only gallery cards into the right-pane **Prompt Builder** without auto-submitting, including unsaved-edit overwrite confirmation (`Cancel` vs. `Replace edits`), unavailable-option badges/warnings when a loaded image references unadvertised ComfyUI options, and non-destructive guidance for metadata-less/corrupt PNGs.
- Canonical generation-parameter extraction (`src/lib/png-metadata.ts` + ADR `2027-01-02`) supporting `$`-titled Anima bindings, standard ComfyUI and Image Saver wired graphs (`UNet loader with Name`, `Sampler Selector`, `Scheduler Selector`, `Input Parameters`, `KSampler`, `CLIPTextEncode`, `EmptyLatentImage`), and `parameters` branch disambiguation, always submitting against the trusted active workflow template.
- **Selected link accent** toggle in the Appearance dialog (using the synced `ui-foundations` `Switch` primitive) persisted in `localStorage` and hydrated before first paint.
- Offline executable gallery BDD coverage (`features/gallery.feature`, 11 scenarios; 35 total scenarios / 329 steps).

### Changed

- Reorganized `/build-prompt` into a unified two-pane iteration workspace: **Gallery** in the primary pane and attached **Prompt Builder** / **Preview & Results** tabs in the secondary pane.
- Simplified the workspace shell to a sidebar-only `WorkspaceFrame` layout with `BrandMark` in the sidebar header and **Appearance** in the sidebar footer, removing the redundant top navigation bar.
- Flattened **Prompt Builder** and **Batch preview** sections out of nested cards into clean hairline-separated inspector sections, and moved the **Queue / Reset** action bar and **Generation parameters** to the top of the Builder.
- Refined attached pane tabs to square, flush-left, unified-background tabs, replaced the pane maximize icon (`SquareIcon` → `ScanIcon`), stepped up light-mode borderless `--card` surfaces, and softened `--input` borders across inputs, `MultiSelectList`, and outline buttons.
- Synced upstream `ui-foundations` updates (`DialogOverlay` `forceRender` and `z-[55]`/`z-[60]`, `SidebarMenu` spacing, reactive `resolvedTheme`, and `Switch`).

### Fixed

- Added a dev-only Nitro v3 Vite middleware plugin (`nitroApiAssetDevFix` in `vite.config.ts`) so browser `<img>` requests (`Sec-Fetch-Dest: image`) to `/api/gallery/$id` dispatch to TanStack Start instead of returning `404`.
- Capped `inflateSync` output (2 MiB) and graph link-resolution step/text budgets so malformed or adversarial PNG metadata degrades cleanly without exhausting server memory.
- Guarded integer/seed extraction and SQLite writes to JavaScript safe integers so 64-bit ComfyUI seeds never trigger `ERR_OUT_OF_RANGE` query errors.
- Isolated gallery route-loader errors so a locked or unwritable gallery index never prevents the Prompt Builder from opening.
- Scoped `DialogContent` transitions to `opacity` and `transform` so short-viewport `max-height` constraints snap immediately on resize, and improved dark-mode `Switch` contrast.

## [0.1.0] - 2027-01-01

### Added

- Shared UI Foundations workspace shell (`AppFrame`, `TopNav`, collapsible desktop sidebar with cross-route state persistence, and mobile slide-over navigation drawer) with direct navigation between **Builder** (`/build-prompt`) and **Diagnostics** (`/test-comfy`).
- Responsive two-pane **Prompt Builder** and **Preview & Results** workspace (`WorkspacePanes`) with resizable split panes, maximize/restore controls, independent pane scrolling, mobile pane switching without horizontal overflow, and a persistent status/error bar visible across all pane modes.
- Appearance controls (`AppearanceDialog` + pre-hydration theme script) supporting **Light**, **Dark**, and **System** color modes, contrast-checked Accent presets (**Blue**, **Violet**, **Emerald**, **Rose**, **Neutral**), and **Neutral** vs. **Accent** sidebar styles persisted across reloads.
- Shell-wrapped workspace error (`WorkspaceError`) and not-found (`WorkspaceNotFound`) views so ComfyUI connection or loader failures keep navigation and retry controls usable.
- Offline executable BDD suite (`features/*.feature` with Playwright + Cucumber against a loopback fake ComfyUI server) covering Anima batch preview, submission, results, diagnostics, and workspace shell behaviors.

### Changed

- Opening `/` now redirects directly to `/build-prompt` as the single canonical Builder route without submitting work.
- Replaced implicit `<form>` Enter submission on single-line settings inputs (`File Name`, `Output Directory`) with an explicit Queue button action that still runs native HTML form validation (`reportValidity()`) before queueing.
- Migrated legacy `localStorage.theme === "auto"` values to resolve as `"system"`.

### Fixed

- Forwarded `orientation` to Base UI `TabsPrimitive.Root` in `src/components/ui/tabs.tsx`.
- Wrapped long unbroken model filenames in the Diagnostics workflow options list so they remain readable on mobile viewports.

### Removed

- TanStack Start starter landing page (`/`), `/about` route, starter `Footer`, external TanStack social links, and starter `styles.css` gradients and typography overrides.
