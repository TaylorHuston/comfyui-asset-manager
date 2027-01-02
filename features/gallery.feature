Feature: Browse, filter, and load ComfyUI outputs from the workspace gallery
  As an image experimenter
  I want to browse and filter ComfyUI outputs in the center gallery pane and click compatible images to load their recorded settings into the adjacent Prompt Builder
  So that I can compare prior generations and iterate rapidly without leaving the workspace, remembering filenames, or mutating original files

  Rule: The gallery scans the configured output folder read-only and stays usable across empty, unconfigured, or malformed-file states

  Scenario: Browsing and sorting indexed images preserves original files read-only
    Given the output gallery contains these Anima images:
      | file            | model       | sampler | scheduler | steps | positive         | age_seconds |
      | older-scene.png | model-a.sft | euler   | normal    | 20    | Morning hillside | 300         |
      | newer-scene.png | model-b.sft | heun    | karras    | 28    | Neon rooftop     | 60          |
    When I open the Anima builder for a workflow with known defaults
    Then the gallery lists images in this order:
      | file            |
      | newer-scene.png |
      | older-scene.png |
    And the gallery cards show only images with no visible metadata text
    And the gallery thumbnail for "newer-scene.png" loads cleanly
    When I toggle the gallery sort order
    Then the gallery lists images in this order:
      | file            |
      | older-scene.png |
      | newer-scene.png |
    And the original gallery PNG files remain unchanged on disk

  Scenario: Refreshing the gallery reflects external file additions and removals
    Given the output gallery contains these Anima images:
      | file        | model       | sampler | scheduler | steps | positive    | age_seconds |
      | keep-me.png | model-a.sft | euler   | normal    | 25    | Forest mist | 200         |
      | drop-me.png | model-a.sft | euler   | normal    | 25    | Old draft   | 100         |
    And I open the Anima builder for a workflow with known defaults
    Then the gallery shows "Showing 2 of 2 images"
    When "added-outside.png" is created and "drop-me.png" is removed outside the app
    And I refresh the gallery
    Then the gallery shows "Showing 2 of 2 images"
    And the gallery lists images in this order:
      | file              |
      | added-outside.png |
      | keep-me.png       |

  Scenario: Unconfigured output folder degrades gracefully without breaking Builder or Diagnostics
    Given the gallery output folder is not configured
    When I open the Anima builder for a workflow with known defaults
    Then the gallery shows the unconfigured folder notice
    And the builder shows the workflow defaults
    When I navigate to "Diagnostics" from the workspace navigation
    Then the system stats show version "fixture-version" and device "Fixture CPU"

  Rule: Multi-facet and creation-date filters use OR within each facet and AND across facets, date bounds, and search text

  Scenario: Combining prompt search with multiple models and samplers matches exact intersections
    Given the output gallery contains these Anima images:
      | file             | model       | sampler  | scheduler | steps | positive        | age_seconds |
      | studio-a.png     | model-a.sft | euler    | normal    | 22    | studio portrait | 400         |
      | studio-b.png     | model-b.sft | heun     | normal    | 24    | studio lighting | 300         |
      | studio-other.png | model-b.sft | dpmpp_2m | karras    | 26    | studio wide     | 200         |
      | forest-a.png     | model-a.sft | euler    | normal    | 22    | forest path     | 100         |
    And I open the Anima builder for a workflow with known defaults
    When I search the gallery for "studio"
    And I filter the gallery by "Base Model" options "model-a.sft" and "model-b.sft"
    And I filter the gallery by "Sampler" options "euler" and "heun"
    Then the gallery shows "Showing 2 of 4 images"
    And the gallery lists images in this order:
      | file         |
      | studio-b.png |
      | studio-a.png |
    When I clear the gallery filters
    Then the gallery shows "Showing 4 of 4 images"

  Scenario: Creation-date presets populate date bounds and manual edits switch to a custom range
    Given the output gallery contains dated Anima images:
      | file             | model       | days_ago |
      | today-run.png    | model-a.sft | 0        |
      | week-run.png     | model-a.sft | 3        |
      | fortnight.png    | model-a.sft | 12       |
      | archive-run.png  | model-a.sft | 45       |
    And I open the Anima builder for a workflow with known defaults
    When I select the creation-date preset "Last 7 days" in the gallery filters
    Then the gallery shows "Showing 2 of 4 images"
    And the gallery lists images in this order:
      | file          |
      | today-run.png |
      | week-run.png  |
    And the gallery filter modal shows "Last 7 days" selected with populated date inputs
    When I set the gallery creation-date "From" filter to 20 days ago
    Then the gallery shows "Showing 3 of 4 images"
    And the gallery lists images in this order:
      | file          |
      | today-run.png |
      | week-run.png  |
      | fortnight.png |
    And no creation-date preset is selected in the gallery filter modal
    When I select the creation-date preset "Any time" in the gallery filters
    Then the gallery shows "Showing 4 of 4 images"

  Scenario: Setting From and To to the same calendar date includes the full local day
    Given the output gallery contains Anima images at local timestamps:
      | file           | model       | local_timestamp  |
      | late-day.png   | model-a.sft | 2026-11-15 22:30 |
      | next-day.png   | model-a.sft | 2026-11-16 01:00 |
    And I open the Anima builder for a workflow with known defaults
    When I set the gallery creation-date range from "2026-11-15" to "2026-11-15"
    Then the gallery shows "Showing 1 of 2 images"
    And the gallery lists images in this order:
      | file         |
      | late-day.png |

  Scenario: Combining creation date with a facet updates the filter badge and resets with Clear all
    Given the output gallery contains dated Anima images:
      | file            | model       | days_ago |
      | today-a.png     | model-a.sft | 0        |
      | today-b.png     | model-b.sft | 0        |
      | old-a.png       | model-a.sft | 15       |
    And I open the Anima builder for a workflow with known defaults
    When I filter the gallery by "Base Model" option "model-a.sft" and creation-date preset "Today"
    Then the gallery Filters button shows badge count 2
    And the gallery shows "Showing 1 of 3 images"
    And the gallery lists images in this order:
      | file        |
      | today-a.png |
    When I click "Clear all" in the gallery filter modal
    Then the gallery shows "Showing 3 of 3 images"
    And the gallery Filters button shows no badge count
    And no jobs have been submitted

  Scenario: An inverted creation-date range displays inline guidance and returns zero matches
    Given the output gallery contains Anima images at local timestamps:
      | file         | model       | local_timestamp  |
      | mid-dec.png  | model-a.sft | 2026-12-15 12:00 |
    And I open the Anima builder for a workflow with known defaults
    When I set the gallery creation-date range from "2026-12-20" to "2026-12-10" while keeping the filter modal open
    Then the gallery filter modal shows inverted date range guidance
    And the gallery shows "Showing 0 of 1 image"

  Rule: Clicking a gallery image while on the Prompt tab reloads compatible settings without auto-submitting

  Scenario: Clicking a compatible Anima image on the Prompt tab preloads its recorded settings without queueing
    Given the output gallery contains these Anima images:
      | file        | model       | sampler | scheduler | steps | positive    | age_seconds |
      | alley.png   | model-b.sft | heun    | karras    | 18    | rainy alley | 60          |
    And I open the Anima builder for a workflow with known defaults
    When I switch to the "Prompt" tab
    And I click the gallery image "alley.png"
    Then "Positive Prompt" still has the value "rainy alley"
    And "Steps" still has the value "18"
    And the Builder axes are selected as "model-b.sft", "heun", and "karras"
    And the Builder shows "Loaded in Builder"
    And no jobs have been submitted

  Scenario: Unsaved Builder edits prompt for confirmation before click-to-load replaces them
    Given the output gallery contains these Anima images:
      | file         | model       | sampler | scheduler | steps | positive     | age_seconds |
      | mountain.png | model-b.sft | heun    | karras    | 19    | snowy summit | 60          |
    And I open the Anima builder for a workflow with known defaults
    When I set "Positive Prompt" to "My unsaved draft"
    And I click the gallery image "mountain.png"
    Then I am asked to confirm replacing unsaved Builder edits
    When I cancel replacing Builder edits
    Then "Positive Prompt" still has the value "My unsaved draft"
    When I switch to the "Preview" tab
    Then the image preview shows "mountain.png"
    When I switch to the "Prompt" tab
    And I click the gallery image "mountain.png"
    And I confirm replacing Builder edits
    Then "Positive Prompt" still has the value "snowy summit"
    And "Steps" still has the value "19"
    And no jobs have been submitted

  Scenario: Standard ComfyUI and Image Saver PNGs load extracted settings into the active Builder template
    Given the output gallery contains an Image Saver workflow image "legacy-saver.png" with model "model-b.sft", sampler "heun", scheduler "karras", steps 26, and prompt "lantern festival"
    And I open the Anima builder for a workflow with known defaults
    When I switch to the "Prompt" tab
    And I click the gallery image "legacy-saver.png"
    Then "Positive Prompt" still has the value "lantern festival"
    And "Steps" still has the value "26"
    And the Builder axes are selected as "model-b.sft", "heun", and "karras"
    When I queue the 1 previewed job
    Then 1 job is submitted to ComfyUI with model "model-b.sft" and prompt "lantern festival"

  Scenario: Metadata-less and corrupt PNGs stay browsable without mutating Builder
    Given the output gallery contains a valid Anima image, a non-Anima ComfyUI image, a plain PNG, and a corrupt PNG
    And I open the Anima builder for a workflow with known defaults
    Then the gallery shows "Showing 4 of 4 images"
    When I switch to the "Prompt" tab
    And I click the gallery image "plain-image.png"
    Then the Builder shows incompatible metadata guidance
    And the builder shows the workflow defaults
    And no jobs have been submitted

  Scenario: Loading an image with an unadvertised model preserves the value with an unavailable notice
    Given the output gallery contains these Anima images:
      | file        | model             | sampler | scheduler | steps | positive      | age_seconds |
      | retired.png | retired-model.sft | euler   | normal    | 24    | vintage watch | 60          |
    And I open the Anima builder for a workflow with known defaults
    When I switch to the "Prompt" tab
    And I click the gallery image "retired.png"
    Then "Models" still includes "retired-model.sft"
    And the builder warns that "retired-model.sft" is not currently advertised by ComfyUI
    And no jobs have been submitted

  Scenario: Completing a queued batch job automatically refreshes the gallery with the new output
    Given I open the Anima builder for a workflow with known defaults
    Then the gallery shows "Showing 0 of 0 images"
    When I queue the 1 previewed job
    And ComfyUI finishes job 1 and writes "batch-result.png" into the output gallery
    Then the gallery shows "Showing 1 of 1 image"
    And the gallery lists images in this order:
      | file             |
      | batch-result.png |

  Scenario: Asset serving rejects invalid identifiers and symlinks outside the output folder
    Given the output gallery contains a valid image and a symlink pointing outside the output folder
    And I open the Anima builder for a workflow with known defaults
    Then the gallery shows "Showing 1 of 1 image"
    And requesting an invalid or traversal gallery asset identifier returns not found
