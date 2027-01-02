import assert from 'node:assert/strict'
import { once } from 'node:events'
import { Then, When } from '@cucumber/cucumber'
import { fixturePromptId } from '../support/fake-comfyui.mjs'

/** Find the displayed job card by its sampler and scheduler label. */
function jobCard(page, configuration) {
  return page
    .locator('main')
    .getByText(configuration, { exact: true })
    .locator('..')
}

/** Verify each image decoded in the browser, not just that a tag exists. */
async function assertLoadedImages(page, configuration, filenames) {
  const card = jobCard(page, configuration)
  for (const filename of filenames) {
    const image = card.getByRole('img', { name: filename, exact: true })
    await image.waitFor({ state: 'visible' })
    await image.evaluate((element) => element.decode())
  }
  assert.equal(await card.getByRole('img').count(), filenames.length)
  assert.equal(await card.getByText('Generating…', { exact: true }).count(), 0)
}

/** Check that a failed job has an error instead of continuing to generate. */
async function assertExecutionError(page, configuration) {
  const card = jobCard(page, configuration)
  await card.getByText('Execution error', { exact: true }).waitFor()
  assert.equal(await card.getByText('Generating…', { exact: true }).count(), 0)
}

When('ComfyUI reports that job {int} failed', function (jobNumber) {
  this.comfyScenario.history.set(fixturePromptId(jobNumber), {
    status: { status_str: 'error' },
    outputs: {},
  })
})

When(
  'ComfyUI finishes job {int} with these images:',
  function (jobNumber, imagesTable) {
    // Divide images between output nodes so the app must collect them all.
    const outputs = Object.fromEntries(
      imagesTable
        .hashes()
        .map((image, index) => [String(index + 1), { images: [image] }]),
    )
    this.comfyScenario.history.set(fixturePromptId(jobNumber), {
      status: { status_str: 'success' },
      outputs,
    })
  },
)

Then(
  'job {int} using {string} is still generating after a status check',
  async function (jobNumber, configuration) {
    const promptId = fixturePromptId(jobNumber)
    const { historyChecks, historyEvents } = this.comfyScenario
    if (!historyChecks.has(promptId)) {
      await once(historyEvents, promptId, {
        signal: AbortSignal.timeout(8_000),
      })
    }
    await jobCard(this.page, configuration)
      .getByText('Generating…', { exact: true })
      .waitFor()
  },
)

Then(
  'the builder shows {int} of {int} jobs complete',
  async function (completed, total) {
    await this.page
      .getByText(`Completed ${completed} / ${total}`, { exact: true })
      .waitFor()
  },
)

Then(
  'the job using {string} shows the loaded images {string} and {string}',
  async function (configuration, first, second) {
    await assertLoadedImages(this.page, configuration, [first, second])
  },
)

Then(
  'the job using {string} shows the loaded image {string}',
  async function (configuration, filename) {
    await assertLoadedImages(this.page, configuration, [filename])
  },
)

Then(
  'the job using {string} (still )shows an execution error',
  async function (configuration) {
    await assertExecutionError(this.page, configuration)
  },
)
