# ComfyUI Asset Manager Agent Guide

This repository owns the early TanStack Start application. The product planning, API shape, and deployment plan are outside this source tree; do not treat them as implemented behavior or copy private planning here.

- Keep the existing package and lockfiles during routine code changes. Use `npm ci`, `npm exec -- tsc --noEmit`, and `npm run build` for focused checks; see [README](README.md) for workflow configuration.
- Keep real workflow exports, prompts, credentials, endpoints, generated output, and dependencies out of Git. Use isolated synthetic graphs for offline testing. Do not expose the prototype to untrusted clients.
- A request to inspect, build, or test does not authorize sending `/prompt` to ComfyUI, starting or changing a managed instance, or downloading models. Confirm the target and action before any authorized live submission.
- Keep accepted behavior in executable Gherkin under `features/`. Run `npm run bdd` against the synthetic workflow and fake ComfyUI; see [Checks](README.md#checks) for targeted runs.
- For SourceSpec queries, follow the [source-scoped commands](README.md#sourcespec) to avoid indexing generated bundles. No mapped path is not proof that code is unused or untested.

## Git workflow

- `main` is the stable branch. `develop` is the integration branch. Start short-lived `change/<slug>`, `fix/<slug>`, or `misc/<slug>` branches from `develop`.
- Integrate changes into `develop`; promote to `main` by pull request. Do not commit application changes directly to `main` after the initial baseline.
- Commits, branch creation, pushes, publication, and deployment require explicit approval. These conventions do not imply that CI, branch protections, or deployment are enabled.
- Within the parent workspace, use its applicable development and Story-Driven Development guidance for later behavior changes.
