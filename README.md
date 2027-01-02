# ComfyUI Asset Manager

VERY EARLY ALPHA BUILD. EXPECT FREQUENT CHANGES. NOT READY FOR ANYONE ELSE TO USE YET.

An early TanStack Start application for ComfyUI image experiments, promoted from the `comfyui-playground` Workbench spike.

The current `/build-prompt` route loads Anima controls, previews a model/sampler/scheduler matrix as jobs, queues selected jobs, and shows available results while the page is open. It is not yet a persistent image gallery, prompt library, model manager, or integration API. The home page and Storybook still contain starter material.

## Local setup

1. Install the existing dependencies with Node.js and npm: `npm ci`.
2. Provide a compatible Anima workflow exported in **ComfyUI API format** at `src/workflows/anima-base-template.json`. The app imports that file at build time. The required node titles and input names are defined in [the Anima bindings](src/types/index.ts). Keep real workflow exports in the ignored `src/workflows/` directory.
3. Set the base URL of your intended ComfyUI server via `COMFYUI_API_URL` in the local process environment or an ignored `.env` file. The browser also needs to reach that base URL to display results with ComfyUI's `/view` endpoint.
4. Run `npm run dev -- --host 127.0.0.1` and open `http://localhost:3000/build-prompt`.

Keep this prototype on loopback or within an explicitly authorized trusted setup. The app does not implement an authentication boundary for generation. The builder and the diagnostic `/test-comfy` route can queue real GPU work; don't use those queue actions to test connectivity.

## Checks

The executable behavior specs in [`features/`](features/) run the real app in Chromium with a synthetic Anima workflow and a loopback-only fake ComfyUI server. They do not need a local workflow, `.env`, or access to a real ComfyUI instance. Use Node 22.13+ (22.x), 24.x, or 26+ (required for built-in `node:sqlite` without flags):

```bash
npm ci
npx playwright install chromium
npm run bdd
npm run bdd -- features/batch-preview.feature
```

To run one scenario, append `:<line>` to the feature path. The baseline covers Anima batch preview, submission, and results, plus ComfyUI diagnostics and the explicit sample-workflow action. It does not run live generation.

For the other checks, install dependencies and provide an ignored workflow template:

- `npm run build` builds the application without starting ComfyUI or queueing work.
- `npm exec -- tsc --noEmit` checks types.
- `npm run storybook` starts the existing component playground.

Secrets, machine-specific configuration, private workflow files, generated outputs, and installed dependencies are local-only.

## SourceSpec

Use [SourceSpec](.sourcespec/README.md) for local code navigation. Scope queries to `src` so the generated Nitro files under `.output/` don't enter the graph:

```bash
~/.sourcespec/bin/sourcespec list functions --scope src
~/.sourcespec/bin/sourcespec inspect expandBatch --scope src
~/.sourcespec/bin/sourcespec list behaviors --scope features
```

The cache is Git-ignored. The `src` scope is for application code; the Gherkin specs and browser steps live under `features/`. The graph does not currently map the TanStack Start server functions as HTTP endpoints.

## License

Original Workbench code retains its [MIT license](LICENSE). Third-party starter material and assets remain subject to their applicable upstream terms.
