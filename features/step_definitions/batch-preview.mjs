import assert from 'node:assert/strict'
import { Given, Then, When } from '@cucumber/cucumber'
import { openAppPage } from '../support/app-page.mjs'
import {
  batchAxis,
  ensureBuilderTab,
  readPreview,
  selectOption,
} from '../support/builder.mjs'

const workflowDefaults = {
  'File Name': 'fixture-image',
  'Output Directory': 'fixture-output',
  'Positive Prompt': 'Synthetic subject',
  'Negative Prompt': 'Synthetic exclusion',
  'Immich Tags': 'fixture-tag',
  Seed: '41',
  Steps: '25',
  CFG: '4.5',
  Width: '832',
  Height: '1216',
}

const defaultSelections = {
  Models: 'model-a.sft',
  Samplers: 'euler',
  Schedulers: 'normal',
}

/** Match an editable text or numeric control by its accessible name. */
function builderField(page, name) {
  return page
    .getByRole('textbox', { name, exact: true })
    .or(page.getByRole('spinbutton', { name, exact: true }))
}

Given(
  'I open the Anima builder for a workflow with known defaults',
  async function () {
    await openAppPage(this.page, this.appUrl, '/build-prompt')
  },
)

When(
  'I add {string}, {string}, and {string} to the batch',
  async function (model, sampler, secondSampler) {
    await selectOption(this.page, 'Models', model)
    await selectOption(this.page, 'Samplers', sampler)
    await selectOption(this.page, 'Samplers', secondSampler)
  },
)

When('I also select the {string} scheduler', async function (scheduler) {
  await selectOption(this.page, 'Schedulers', scheduler)
})

When('I set {string} to {string}', async function (field, value) {
  await ensureBuilderTab(this.page)
  await builderField(this.page, field).fill(value)
})

When('I clear the {string} selection', async function (axis) {
  await ensureBuilderTab(this.page)
  await batchAxis(this.page, axis)
    .getByRole('button', { name: 'Clear' })
    .click()
})

When(
  'I replace the default batch selections with {string}, {string}, and {string}',
  async function (model, sampler, scheduler) {
    await ensureBuilderTab(this.page)
    for (const [axis, option] of Object.entries({
      Models: model,
      Samplers: sampler,
      Schedulers: scheduler,
    })) {
      await batchAxis(this.page, axis)
        .getByRole('button', { name: 'Clear' })
        .click()
      await selectOption(this.page, axis, option)
    }
  },
)

When('I reset to workflow defaults', async function () {
  await ensureBuilderTab(this.page)
  await this.page.getByRole('button', { name: 'Reset defaults' }).click()
})

Then('the builder shows the workflow defaults', async function () {
  await ensureBuilderTab(this.page)
  for (const [field, expectedValue] of Object.entries(workflowDefaults)) {
    const value = await builderField(this.page, field).inputValue()
    assert.equal(value, expectedValue, field)
  }

  for (const [axis, expectedSelection] of Object.entries(defaultSelections)) {
    const group = batchAxis(this.page, axis)
    assert.equal(
      await group.getByRole('checkbox', { checked: true }).count(),
      1,
      axis,
    )
    assert.ok(
      await group
        .getByRole('checkbox', { name: expectedSelection, exact: true })
        .isChecked(),
      axis,
    )
  }
})

Then('the preview contains these combinations:', async function (combinations) {
  const runs = await readPreview(this.page)
  const actual = runs.map(({ model, sampler, scheduler }) =>
    JSON.stringify([model, sampler, scheduler]),
  )
  const expected = combinations.rows().map((row) => JSON.stringify(row))
  // The combinations are the contract here, not the order they are displayed.
  assert.deepEqual(actual.sort(), expected.sort())
})

Then(
  'each previewed job uses {string} and {int} steps',
  async function (positive, steps) {
    const runs = await readPreview(this.page)
    assert.ok(runs.length > 0)
    for (const run of runs) {
      assert.equal(run.positive, positive)
      assert.equal(run.steps, steps)
    }
  },
)

Then('I can queue {int} job(s)', async function (count) {
  await ensureBuilderTab(this.page)
  const button = this.page.getByRole('button', {
    name: `Queue ${count} job${count === 1 ? '' : 's'}`,
    exact: true,
  })
  await button.waitFor({ state: 'visible' })
  assert.ok(await button.isEnabled())
})

Then('the preview is empty', async function () {
  assert.deepEqual(await readPreview(this.page), [])
})

Then('I cannot queue the batch', async function () {
  await ensureBuilderTab(this.page)
  const button = this.page.getByRole('button', {
    name: 'Queue 0 jobs',
    exact: true,
  })
  assert.ok(await button.isDisabled())
})

Then('no jobs have been submitted', function () {
  assert.equal(this.comfyScenario.submissions.length, 0)
})
