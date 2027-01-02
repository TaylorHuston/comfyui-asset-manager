import assert from 'node:assert/strict'
import { Given, Then, When } from '@cucumber/cucumber'
import template from '../fixtures/anima-template.json' with { type: 'json' }
import {
  ensureBuilderTab,
  readPreview,
  selectOption,
} from '../support/builder.mjs'

/** Read the axes from an actual submitted synthetic graph, not from the form. */
function submittedConfigurations(submissions) {
  return submissions.map(({ payload }) => {
    const graph = payload.prompt
    return [
      graph['1'].inputs.unet_name,
      graph['2'].inputs.sampler_name,
      graph['3'].inputs.scheduler,
    ]
  })
}

Given('ComfyUI will reject job {int}', function (jobNumber) {
  this.comfyScenario.rejectSubmission = jobNumber
})

When('I select {string} under {string}', async function (option, axis) {
  await selectOption(this.page, axis, option)
})

When('I queue the {int} previewed job(s)', async function (count) {
  const preview = await readPreview(this.page)
  assert.equal(preview.length, count)
  this.previewedConfigurations = preview.map(
    ({ model, sampler, scheduler }) => [model, sampler, scheduler],
  )
  await ensureBuilderTab(this.page)
  await this.page
    .getByRole('button', {
      name: `Queue ${count} job${count === 1 ? '' : 's'}`,
      exact: true,
    })
    .click()
})

Then('the builder reports {int} job(s) queued', async function (count) {
  await this.page
    .getByText(`Queued ${count} job${count === 1 ? '' : 's'}`, { exact: true })
    .waitFor()
})

Then(
  'ComfyUI receives one complete workflow with the original defaults',
  function () {
    const payloads = this.comfyScenario.submissions.map(
      ({ payload }) => payload,
    )
    assert.deepEqual(payloads, [{ prompt: template }])
  },
)

Then(
  'ComfyUI receives these configurations in preview order:',
  function (configurations) {
    const submitted = submittedConfigurations(this.comfyScenario.submissions)
    assert.deepEqual(submitted, this.previewedConfigurations)
    assert.deepEqual(
      submitted.map((configuration) => JSON.stringify(configuration)).sort(),
      configurations
        .rows()
        .map((configuration) => JSON.stringify(configuration))
        .sort(),
    )
  },
)

Then(
  'every submitted workflow uses {string}, {string}, and {int} steps',
  function (positive, negative, steps) {
    const submissions = this.comfyScenario.submissions
    assert.ok(
      submissions.length > 0,
      'Expected at least one submitted workflow',
    )
    for (const { payload } of submissions) {
      const graph = payload.prompt
      assert.equal(graph['10'].inputs.string_b, positive)
      assert.equal(graph['11'].inputs.string_b, negative)
      assert.equal(graph['4'].inputs.int, steps)
      assert.deepEqual(
        graph['6'],
        template['6'],
        'The workflow seed should be unchanged',
      )
    }
  },
)

Then('the builder reports the submission rejection', async function () {
  await this.page.getByText(/^Error: .*Fixture rejected the job/).waitFor()
})

Then(
  'only the accepted job using {string} and {string} remains visible',
  async function (sampler, scheduler) {
    await this.page.getByText('Completed 0 / 1', { exact: true }).waitFor()
    await this.page
      .getByText(`${sampler} / ${scheduler}`, { exact: true })
      .waitFor()
  },
)

Then('ComfyUI receives only the first {int} previewed jobs', function (count) {
  assert.deepEqual(
    submittedConfigurations(this.comfyScenario.submissions),
    this.previewedConfigurations.slice(0, count),
  )
})
