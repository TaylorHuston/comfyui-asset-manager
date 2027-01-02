# ADR: Canonical Generation Parameters and Model-Family Workflow Scoping

- Status: Accepted
- Date: 2027-01-02
- Related Change / specs: `features/gallery.feature`
- Supersedes: —
- Superseded by: —

## Context

ComfyUI output PNGs embed their execution graph (`tEXt:prompt`) and sometimes A1111-style `tEXt:parameters` text, but graphs evolve over time and vary across workflows:

- Current Anima Builder templates expose explicit `$`-titled binding nodes (`$model_name`, `$sampler`, `$scheduler`, `$positive`, `$negative`, etc.).
- Earlier and ad-hoc ComfyUI workflows use standard nodes (`UNETLoader`, `CheckpointLoaderSimple`, `KSampler`, `CLIPTextEncode`, `EmptyLatentImage`) or Image Saver helper nodes (`UNet loader with Name (Image Saver)`, `Sampler Selector (Image Saver)`, `Scheduler Selector (Image Saver)`, `Input Parameters (Image Saver)`, literal nodes, and multi-branch graphs) without `$`-titled nodes.

Coupling gallery click-to-load to exact `$`-titled template matches prevented loading older ComfyUI outputs into the Builder and blocked the future goal of loading any image produced with a given base-model family (for example, any Anima image) into any compatible saved workflow for that family.

## Decision

Decouple **metadata extraction** from **target workflow execution** around a canonical generation-parameter contract:

1. **Canonical parameter boundary:** Gallery indexing normalizes embedded PNG metadata into a flat, workflow-agnostic parameter record (`model`, `sampler`, `scheduler`, `steps`, `cfg`, `seed`, `width`, `height`, `positive`, `negative`, plus optional workflow-specific fields).
2. **Layered extraction:** Extraction checks `$`-titled workflow bindings first, then resolves wired ComfyUI graph inputs (`KSampler`, loaders, Image Saver selectors/literals, conditioning chains, and `EmptyLatentImage`) with `tEXt:parameters` used to disambiguate multi-sampler graphs and fill remaining gaps.
3. **Active-workflow submission:** Clicking any image with extractable generation parameters populates the active Builder workflow (falling back to workflow defaults for fields the source image did not record). When submitting, the server patches the source PNG's embedded graph only if it matches the active template's `$`-titled bindings; otherwise it applies the Builder's canonical overrides to the active saved workflow template.
4. **Future multi-workflow scoping (deferred until multi-workflow slice):** Saved workflows will declare a `modelFamily` (e.g., `anima`, `sdxl`, `flux`) alongside their node bindings. Images will resolve a `modelFamily` from graph signals (such as text-encoder/loader nodes) and optional model-registry metadata so compatible workflows can be scoped by base-model family without rewriting gallery extraction.

## Options Considered

- **Require exact `$`-titled bindings for click-to-load:** Simplest submission path, but excludes historical/external ComfyUI outputs and ties gallery usability to a single workflow revision. Rejected.
- **Re-execute every loaded PNG's raw embedded graph:** Preserves arbitrary node topologies, but breaks when older graphs contain obsolete multi-branch savers or incompatible nodes and cannot move an image's parameters onto a newer saved workflow. Excluded as the default path (can still be added later as an explicit "re-run original graph" action).
- **Canonical parameter model + active-workflow submission (Selected):** Keeps extraction reusable across workflow versions, supports older ComfyUI/Image Saver outputs immediately, and provides a clean boundary for future model-family workflow libraries.

## Consequences

- **Positive:** Nearly all ComfyUI PNGs (including older Image Saver and standard `KSampler` graphs) become filterable and click-to-load in the Builder immediately, without duplicating extraction logic per workflow.
- **Negative:** Complex multi-pass or non-standard custom-node workflows may only populate a subset of canonical fields, and custom nodes outside the active template (such as bespoke LoRA stacks from non-`$` graphs) are not silently carried over when submitting through the active template.
- **Constraints for future work:** New saved workflows should bind against the canonical parameter names (via `$`-titled nodes or explicit field bindings) and declare their target `modelFamily`. Bump `PNG_METADATA_PARSER_VERSION` whenever extraction rules expand so local SQLite indexes re-parse automatically.

## Validation

- **Planned & executed (2027-01-02):** Offline BDD scenarios in `features/gallery.feature` verifying `$`-bound Anima PNGs, standard/Image Saver ComfyUI PNGs (click-to-load + submission via active template), and metadata-less/corrupt PNG handling; plus live index verification across multi-workflow ComfyUI PNG samples.

## Reconsider When

- Users need to preserve arbitrary custom-node subgraphs (e.g., LoRA chains, ControlNets, IP-Adapters) when iterating from an image that did not come from a saved `$`-bound template — at which point add an explicit "re-run original graph" or LoRA-extraction extension rather than breaking the canonical parameter boundary.
