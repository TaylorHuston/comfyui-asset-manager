# Changelog

All notable user-facing changes to ComfyUI Asset Manager are documented here.

This project follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Shared UI Foundations workspace shell (`AppFrame`, `TopNav`, collapsible desktop sidebar with cross-route state persistence, and mobile slide-over navigation drawer) with direct navigation between **Builder** (`/build-prompt`) and **Diagnostics** (`/test-comfy`).
- Responsive two-pane **Prompt Builder** and **Preview & Results** workspace (`WorkspacePanes`) with resizable split panes, maximize/restore controls, independent pane scrolling, mobile pane switching without horizontal overflow, and a persistent status/error bar visible across all pane modes.
- Appearance controls (`AppearanceDialog` + pre-hydration theme script) supporting **Light**, **Dark**, and **System** color modes, contrast-checked Accent presets (**Blue**, **Violet**, **Emerald**, **Rose**, **Neutral**), and **Neutral** vs. **Accent** sidebar styles persisted across reloads.
- Shell-wrapped workspace error (`WorkspaceError`) and not-found (`WorkspaceNotFound`) views so ComfyUI connection or loader failures keep navigation and retry controls usable.
- Offline executable BDD suite (`features/*.feature` with Playwright + Cucumber against a loopback fake ComfyUI server) covering Anima batch preview, submission, results, diagnostics, and workspace shell behaviors.

### Changed

- Opening `/` now redirects directly to `/build-prompt` as the single canonical Builder route without submitting work.
- Replaced implicit `<form>` Enter submission on single-line settings inputs (`File Name`, `Output Directory`) with an explicit Queue button action to prevent accidental ComfyUI submissions.
- Migrated legacy `localStorage.theme === "auto"` values to resolve as `"system"`.

### Removed

- TanStack Start starter landing page (`/`), `/about` route, starter `Footer`, external TanStack social links, and starter `styles.css` gradients and typography overrides.
