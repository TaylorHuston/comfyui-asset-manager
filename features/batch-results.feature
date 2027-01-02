Feature: Follow Anima batch results
  As an image experimenter
  I want to see the outcome of each queued job
  So that I can find generated images and tell which jobs failed

  Background:
    Given I open the Anima builder for a workflow with known defaults

  Scenario: A pending job shows its images when it finishes
    When I queue the 1 previewed job
    Then job 1 using "euler / normal" is still generating after a status check
    And the builder shows 0 of 1 jobs complete
    When ComfyUI finishes job 1 with these images:
      | filename         | subfolder       | type   |
      | first image.png  | comparison set  | output |
      | second+image.png |                  | temp   |
    Then the builder shows 1 of 1 jobs complete
    And the job using "euler / normal" shows the loaded images "first image.png" and "second+image.png"

  Scenario: An execution failure does not prevent another job from finishing
    When I select "heun" under "Samplers"
    And I queue the 2 previewed jobs
    And ComfyUI reports that job 1 failed
    Then the job using "euler / normal" shows an execution error
    And job 2 using "heun / normal" is still generating after a status check
    And the builder shows 0 of 2 jobs complete
    When ComfyUI finishes job 2 with these images:
      | filename  | subfolder | type   |
      | heun.png  |           | output |
    Then the builder shows 1 of 2 jobs complete
    And the job using "heun / normal" shows the loaded image "heun.png"
    And the job using "euler / normal" still shows an execution error
