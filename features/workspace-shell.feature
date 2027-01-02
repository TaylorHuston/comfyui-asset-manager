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
    When I navigate to "Diagnostics" from the workspace navigation
    Then the system stats show version "fixture-version" and device "Fixture CPU"
    And no jobs have been submitted
    When I navigate to "Builder" from the workspace navigation
    Then I am in the Anima builder workspace

  Scenario: Maximizing the Preview and Results pane preserves unsaved builder edits
    Given I open the Anima builder for a workflow with known defaults
    When I set "Positive Prompt" to "Studio comparison"
    And I select "model-b.sft" under "Models"
    And I maximize the "Preview & Results" pane
    And I restore the split workspace panes
    Then "Positive Prompt" still has the value "Studio comparison"
    And "Models" still includes "model-b.sft"

  Scenario: Retired starter About page shows the workspace not-found view
    When I visit the retired About route
    Then I see the workspace not-found view with a link back to the Builder

  Scenario: Appearance preferences persist across reloads and honor legacy auto theme
    Given my browser has the legacy auto theme preference stored
    When I open the Anima builder for a workflow with known defaults
    Then the page resolves a light or dark color scheme cleanly
    When I open the Appearance dialog and select Dark mode, Violet accent, and Accent sidebar
    And I reload the workspace
    Then Dark mode, Violet accent, and Accent sidebar remain active
