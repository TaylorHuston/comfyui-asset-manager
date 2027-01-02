Feature: Inspect gallery images in a fitted Preview tab and 1:1 full-resolution lightbox
  As an image experimenter
  I want a dedicated Preview tab in the right pane that shows the selected gallery image resized to fit and opens a 1:1 pannable full-resolution view when clicked
  So that I can inspect image composition and pixel detail without losing unsaved prompt edits or leaving the workspace

  Rule: The right pane opens on Preview with tabs ordered Preview, Prompt, and Jobs and fits selected images without cropping

  Scenario: Opening the workspace shows Preview by default and fits selected images cleanly even after filtering
    Given the output gallery contains an Anima image "landscape.png" sized 1200 by 800 with model "model-a.sft" and prompt "golden valley"
    And the output gallery contains an Anima image "portrait.png" sized 600 by 900 with model "model-b.sft" and prompt "midnight tower"
    When I open the Anima builder for a workflow with known defaults
    Then the right pane tabs appear in order "Preview", "Prompt", "Jobs"
    And the "Preview" tab is active
    And the image preview shows its empty state
    When I click the gallery image "landscape.png"
    Then the image preview shows "landscape.png" sized 1200 by 800 fitted inside the pane
    When I search the gallery for "midnight"
    Then the gallery shows "Showing 1 of 2 images"
    And the image preview shows "landscape.png" sized 1200 by 800 fitted inside the pane
    And no jobs have been submitted

  Scenario: Browsing on Preview or Jobs preserves unsaved Prompt edits and supports explicit Load into Prompt
    Given the output gallery contains these Anima images:
      | file         | model       | sampler | scheduler | steps | positive     | age_seconds |
      | mountain.png | model-b.sft | heun    | karras    | 19    | snowy summit | 120         |
      | alley.png    | model-b.sft | euler   | normal    | 22    | rainy alley  | 60          |
    And I open the Anima builder for a workflow with known defaults
    When I set "Positive Prompt" to "My unsaved draft"
    And I switch to the "Preview" tab
    And I click the gallery image "mountain.png"
    Then no overwrite confirmation is shown
    And the image preview shows "mountain.png"
    When I switch to the "Jobs" tab
    And I click the gallery image "alley.png"
    Then no overwrite confirmation is shown
    And "Positive Prompt" still has the value "My unsaved draft"
    When I switch to the "Preview" tab
    Then the image preview shows "alley.png"
    When I click "Load into Prompt" from the image preview
    Then I am asked to confirm replacing unsaved Builder edits
    When I cancel replacing Builder edits
    Then the "Preview" tab is active
    And "Positive Prompt" still has the value "My unsaved draft"
    When I switch to the "Preview" tab
    And I click "Load into Prompt" from the image preview
    And I confirm replacing Builder edits
    Then the "Prompt" tab is active
    And "Positive Prompt" still has the value "rainy alley"
    And "Steps" still has the value "22"
    And no jobs have been submitted

  Scenario: Valid metadata-less PNGs stay previewable while corrupt PNGs degrade cleanly and recover
    Given the output gallery contains a valid Anima image, a non-Anima ComfyUI image, a plain PNG, and a corrupt PNG
    And I open the Anima builder for a workflow with known defaults
    When I click the gallery image "plain-image.png"
    Then the image preview shows "plain-image.png"
    And "Load into Prompt" is disabled with incompatible metadata explanation
    When I open the 1:1 full-resolution lightbox from the image preview
    Then the 1:1 lightbox is open for "plain-image.png"
    When I press Escape to close the 1:1 lightbox
    Then the 1:1 lightbox is closed
    When I click the gallery image "corrupt-image.png"
    Then the image preview shows an unreadable image fallback without a lightbox trigger
    When I click the gallery image "valid-anima.png"
    Then the image preview shows "valid-anima.png"
    And no jobs have been submitted

  Scenario: Tapping a gallery image on mobile switches directly to the right pane without overflow
    Given a narrow mobile viewport
    And the output gallery contains an Anima image "mobile-shot.png" sized 1200 by 800 with model "model-a.sft" and prompt "coastal cliff"
    And I open the Anima builder for a workflow with known defaults
    When I click the gallery image "mobile-shot.png"
    Then the image preview shows "mobile-shot.png" sized 1200 by 800 fitted inside the pane
    And the page has no horizontal overflow

  Rule: Clicking the preview image opens a full-viewport 1:1 native-pixel lightbox with drag panning and safe dismissal

  Scenario: Small images render centered at exact 1:1 native pixels and dismiss via Escape, Close, and backdrop click
    Given the output gallery contains an Anima image "small-icon.png" sized 120 by 90 with model "model-a.sft" and prompt "mini emblem"
    And I open the Anima builder for a workflow with known defaults
    When I click the gallery image "small-icon.png"
    And I open the 1:1 full-resolution lightbox from the image preview
    Then the 1:1 lightbox is open for "small-icon.png"
    And the 1:1 lightbox image renders at exact 120 by 90 pixels
    When I click directly on the 1:1 lightbox image
    Then the 1:1 lightbox is open for "small-icon.png"
    When I press Escape to close the 1:1 lightbox
    Then the 1:1 lightbox is closed
    And focus returns to the preview image trigger
    When I open the 1:1 full-resolution lightbox from the image preview
    And I click the 1:1 lightbox close button
    Then the 1:1 lightbox is closed
    When I open the 1:1 full-resolution lightbox from the image preview
    And I click the 1:1 lightbox backdrop outside the image
    Then the 1:1 lightbox is closed

  Scenario: Large images render at exact 1:1 native pixels, start centered, and pan via mouse drag without closing on release
    Given the output gallery contains an Anima image "large-poster.png" sized 2400 by 1800 with model "model-b.sft" and prompt "sprawling metropolis"
    And I open the Anima builder for a workflow with known defaults
    When I set "Positive Prompt" to "Keep this draft"
    And I switch to the "Preview" tab
    And I click the gallery image "large-poster.png"
    And I open the 1:1 full-resolution lightbox from the image preview
    Then the 1:1 lightbox is open for "large-poster.png"
    And the 1:1 lightbox image renders at exact 2400 by 1800 pixels
    And the 1:1 lightbox starts scrolled toward the center
    When I drag to pan the 1:1 lightbox image by 180 horizontally and 120 vertically
    Then the 1:1 lightbox remains open and its scroll position changed
    When I click directly on the 1:1 lightbox image
    Then the 1:1 lightbox is open for "large-poster.png"
    When I click the 1:1 lightbox close button
    Then the 1:1 lightbox is closed
    And the image preview shows "large-poster.png"
    And "Positive Prompt" still has the value "Keep this draft"
    And no jobs have been submitted
