Feature: Preview an Anima batch
  As an image experimenter
  I want to preview the combinations of models, samplers, and schedulers
  So that I know what will run before I queue any work

  Background:
    Given I open the Anima builder for a workflow with known defaults

  Scenario: Start with one job using the workflow defaults
    Then the builder shows the workflow defaults
    And the preview contains these combinations:
      | model        | sampler  | scheduler |
      | model-a.sft  | euler    | normal    |
    And I can queue 1 job
    And no jobs have been submitted

  Scenario: Preview every combination without submitting the batch
    When I add "model-b.sft", "heun", and "dpmpp_2m" to the batch
    And I set "Positive Prompt" to "A synthetic comparison"
    And I set "Steps" to "32"
    Then the preview contains these combinations:
      | model        | sampler  | scheduler |
      | model-a.sft  | euler    | normal    |
      | model-a.sft  | heun     | normal    |
      | model-a.sft  | dpmpp_2m | normal    |
      | model-b.sft  | euler    | normal    |
      | model-b.sft  | heun     | normal    |
      | model-b.sft  | dpmpp_2m | normal    |
    And each previewed job uses "A synthetic comparison" and 32 steps
    And I can queue 6 jobs
    And no jobs have been submitted

  Scenario: Include every selected scheduler in the preview
    When I also select the "karras" scheduler
    Then the preview contains these combinations:
      | model       | sampler | scheduler |
      | model-a.sft | euler   | normal    |
      | model-a.sft | euler   | karras    |
    And I can queue 2 jobs
    And no jobs have been submitted

  Scenario Outline: Clearing a required selection leaves no jobs to queue
    When I clear the "<axis>" selection
    Then the preview is empty
    And I cannot queue the batch
    And no jobs have been submitted

    Examples:
      | axis       |
      | Models     |
      | Samplers   |
      | Schedulers |

  Scenario: Reset restores form values and selections
    When I set "Positive Prompt" to "Temporary prompt"
    And I set "Steps" to "32"
    And I replace the default batch selections with "model-b.sft", "heun", and "karras"
    And I reset to workflow defaults
    Then the builder shows the workflow defaults
    And the preview contains these combinations:
      | model        | sampler  | scheduler |
      | model-a.sft  | euler    | normal    |
    And I can queue 1 job
    And no jobs have been submitted
