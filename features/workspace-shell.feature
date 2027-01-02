Feature: Navigate and customize the ComfyUI workspace shell
  As an image experimenter
  I want ComfyUI Asset Manager to open directly into a responsive two-pane workspace with clear navigation and saved appearance preferences
  So that I can iterate on Anima experiments and inspect ComfyUI diagnostics without starter-template clutter or losing unsaved edits

  Scenario: Opening the application enters the Anima workspace without submitting work
    When I open the application root
    Then I am in the Anima builder workspace
    And the builder shows the workflow defaults
    And the preview contains these combinations:
      | model       | sampler | scheduler |
      | model-a.sft | euler   | normal    |
    And no jobs have been submitted

  Scenario: Navigating between Builder and Diagnostics stays inside the shared shell
    Given I open the Anima builder for a workflow with known defaults
    Then the workspace navigation lists only "Builder" and "Diagnostics"
    And "Builder" is marked active in the workspace navigation
    When I navigate to "Diagnostics" from the workspace navigation
    Then the system stats show version "fixture-version" and device "Fixture CPU"
    And "Diagnostics" is marked active in the workspace navigation
    And no jobs have been submitted
    When I navigate to "Builder" from the workspace navigation
    Then I am in the Anima builder workspace
    And "Builder" is marked active in the workspace navigation

  Scenario: Maximizing the Gallery pane preserves unsaved builder edits
    Given I open the Anima builder for a workflow with known defaults
    Then each batch axis exposes its accessible group name
    When I set "Positive Prompt" to "Studio comparison"
    And I select "model-b.sft" under "Models"
    And I maximize the "Gallery" pane
    And I restore the split workspace panes
    Then "Positive Prompt" still has the value "Studio comparison"
    And "Models" still includes "model-a.sft"
    And "Models" still includes "model-b.sft"

  Scenario: Pressing Enter in single-line settings fields does not queue work
    Given I open the Anima builder for a workflow with known defaults
    When I press Enter in the "File Name" field
    And I press Enter in the "Output Directory" field
    Then no jobs have been submitted

  Scenario: Toggling the desktop sidebar preserves queued results and builder controls
    Given I open the Anima builder for a workflow with known defaults
    When I select "heun" under "Samplers"
    And I queue the 2 previewed jobs
    Then the builder reports 2 jobs queued
    And the sidebar summary shows 2 planned jobs and "0 / 2" results
    When ComfyUI finishes job 1 with these images:
      | filename          | subfolder | type   |
      | sidebar-check.png | temp      | output |
    And ComfyUI reports that job 2 failed
    Then the builder shows 1 of 2 jobs complete
    And the job using "euler / normal" shows the loaded image "sidebar-check.png"
    And the job using "heun / normal" shows an execution error
    When I collapse the desktop sidebar
    Then the builder reports 2 jobs queued
    And the job using "euler / normal" shows the loaded image "sidebar-check.png"
    And the job using "heun / normal" still shows an execution error
    And "Samplers" still includes "heun"
    When I expand the desktop sidebar
    Then the workspace navigation lists only "Builder" and "Diagnostics"
    When I navigate to "Diagnostics" from the workspace navigation
    Then the system stats show version "fixture-version" and device "Fixture CPU"

  Scenario: Queue rejections remain visible when Prompt Builder is maximized on desktop
    Given ComfyUI will reject job 1
    And I open the Anima builder for a workflow with known defaults
    When I maximize the "Prompt Builder" pane
    And I click the "Queue 1 job" button
    Then the submission rejection is visible in the active builder pane

  Scenario: Narrow viewports switch panes without overflow, keep edits, and surface queue errors
    Given a narrow mobile viewport
    And ComfyUI will reject job 2
    And I open the Anima builder for a workflow with known defaults
    Then the page has no horizontal overflow
    When I switch to the "Prompt Builder" pane on mobile
    Then the page has no horizontal overflow
    When I set "Positive Prompt" to "Studio comparison"
    And I select "model-b.sft" under "Models"
    And I switch to the "Gallery" pane on mobile
    Then the page has no horizontal overflow
    When I switch to the "Prompt Builder" pane on mobile
    Then "Positive Prompt" still has the value "Studio comparison"
    And "Models" still includes "model-a.sft"
    And "Models" still includes "model-b.sft"
    When I click the "Queue 2 jobs" button
    Then the submission rejection is visible in the active builder pane
    When I switch to the "Gallery" pane on mobile
    Then the submission rejection is visible in the active builder pane
    When I open the mobile sidebar drawer and navigate to "Diagnostics"
    Then the system stats show version "fixture-version" and device "Fixture CPU"
    And the page has no horizontal overflow

  Scenario: ComfyUI loader failures keep the workspace shell and navigation usable
    Given ComfyUI is unavailable for read-only lookups
    When I open the Builder route while ComfyUI is unavailable
    Then I see the workspace error view inside the shared shell
    And no jobs have been submitted

  Scenario: Retired starter About page shows the workspace not-found view
    When I visit the retired About route
    Then I see the workspace not-found view with a link back to the Builder

  Scenario: Appearance preferences default cleanly, honor legacy auto theme, and persist across reloads
    Given my browser prefers dark mode and has the legacy auto theme preference stored
    When I open the Anima builder for a workflow with known defaults
    Then the page resolves dark mode from the legacy auto preference
    And the Appearance dialog defaults to System mode, Blue accent, and Neutral sidebar
    And the Appearance dialog remains scrollable within a short viewport
    When I select Dark mode, Violet accent, and Accent sidebar in the Appearance dialog
    And the OS color scheme switches to light before reload
    And I reload the workspace
    Then Dark mode, Violet accent, and Accent sidebar remain active
