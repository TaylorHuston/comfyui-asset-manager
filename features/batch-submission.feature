Feature: Submit an Anima batch
  As an image experimenter
  I want to queue the jobs I previewed
  So that ComfyUI runs the configurations I chose and I know which jobs it accepted

  Background:
    Given I open the Anima builder for a workflow with known defaults

  Scenario: Queue one job with the workflow defaults
    When I queue the 1 previewed job
    Then the builder reports 1 job queued
    And ComfyUI receives one complete workflow with the original defaults

  Scenario: Queue the previewed configurations in order
    When I select "model-b.sft" under "Models"
    And I select "heun" under "Samplers"
    And I set "Positive Prompt" to "A comparison subject"
    And I set "Negative Prompt" to "A comparison exclusion"
    And I set "Steps" to "32"
    And I queue the 4 previewed jobs
    Then the builder reports 4 jobs queued
    And ComfyUI receives these configurations in preview order:
      | model       | sampler | scheduler |
      | model-a.sft | euler   | normal    |
      | model-a.sft | heun    | normal    |
      | model-b.sft | euler   | normal    |
      | model-b.sft | heun    | normal    |
    And every submitted workflow uses "A comparison subject", "A comparison exclusion", and 32 steps

  Scenario: Stop submitting at the first rejected job
    Given ComfyUI will reject job 2
    When I select "heun" under "Samplers"
    And I select "dpmpp_2m" under "Samplers"
    And I queue the 3 previewed jobs
    Then the builder reports the submission rejection
    And only the accepted job using "euler" and "normal" remains visible
    And ComfyUI receives only the first 2 previewed jobs
