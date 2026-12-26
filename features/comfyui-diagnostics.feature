Feature: Check a ComfyUI connection
  As an app operator
  I want to inspect ComfyUI and optionally queue a sample workflow
  So that checking the connection does not start generation unless I ask it to

  Background:
    Given I open the ComfyUI diagnostics page

  Scenario: Inspect the connection without submitting a job
    Then the system stats show version "fixture-version" and device "Fixture CPU"
    And the diagnostics list these available choices:
      | category   | choice      |
      | Models     | model-a.sft |
      | Models     | model-b.sft |
      | Samplers   | euler       |
      | Samplers   | heun        |
      | Samplers   | dpmpp_2m    |
      | Schedulers | normal      |
      | Schedulers | karras      |
    And no jobs have been submitted

  Scenario: Explicitly queue the sample workflow
    Given no jobs have been submitted
    When I queue the sample workflow
    Then ComfyUI receives one complete workflow with the original defaults
