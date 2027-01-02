import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { Given, Then, When } from '@cucumber/cucumber'
import { batchAxis, ensureBuilderTab } from '../support/builder.mjs'
import { fixturePromptId } from '../support/fake-comfyui.mjs'
import {
  buildAnimaPrompt,
  buildSyntheticPng,
  writeFixturePng,
} from '../support/png-fixture.mjs'

function hashFile(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex')
}

function formatLocalDate(date) {
  const year = String(date.getFullYear()).padStart(4, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

async function openFilterModal(page) {
  const dialog = page.getByRole('dialog', {
    name: 'Filter gallery',
    exact: true,
  })
  if (await dialog.isVisible()) return dialog
  await page.getByRole('button', { name: /^Filters/ }).click()
  await dialog.waitFor({ state: 'visible' })
  return dialog
}

async function closeFilterModal(dialog) {
  await dialog.getByRole('button', { name: 'Done', exact: true }).click()
  await dialog.waitFor({ state: 'hidden' })
}

Given(
  'the output gallery contains dated Anima images:',
  function (imagesTable) {
    const now = new Date()
    const baseNoon = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      12,
      0,
      0,
      0,
    )
    const rows = imagesTable.hashes()
    rows.forEach((row, index) => {
      const daysAgo = Number(row.days_ago ?? 0)
      const dt = new Date(
        baseNoon.getFullYear(),
        baseNoon.getMonth(),
        baseNoon.getDate() - daysAgo,
        12,
        0,
        Math.max(0, 50 - index),
        0,
      )
      const prompt = buildAnimaPrompt({
        model: row.model ?? 'model-a.sft',
        positive: row.positive ?? row.file,
      })
      writeFixturePng(this.galleryOutputDir, row.file, {
        prompt,
        mtimeSeconds: Math.floor(dt.getTime() / 1000),
      })
    })
  },
)

Given(
  'the output gallery contains Anima images at local timestamps:',
  function (imagesTable) {
    for (const row of imagesTable.hashes()) {
      const match = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(
        row.local_timestamp.trim(),
      )
      if (!match) {
        throw new Error(`Invalid local_timestamp: ${row.local_timestamp}`)
      }
      const dt = new Date(
        Number(match[1]),
        Number(match[2]) - 1,
        Number(match[3]),
        Number(match[4]),
        Number(match[5]),
        0,
        0,
      )
      const prompt = buildAnimaPrompt({
        model: row.model ?? 'model-a.sft',
        positive: row.file,
      })
      writeFixturePng(this.galleryOutputDir, row.file, {
        prompt,
        mtimeSeconds: Math.floor(dt.getTime() / 1000),
      })
    }
  },
)

Given(
  'the output gallery contains these Anima images:',
  function (imagesTable) {
    this.originalFileSnapshots = new Map()
    const nowSec = Math.floor(Date.now() / 1000)

    for (const row of imagesTable.hashes()) {
      const mtimeSeconds = nowSec - Number(row.age_seconds ?? 60)
      const prompt = buildAnimaPrompt({
        model: row.model,
        sampler: row.sampler,
        scheduler: row.scheduler,
        steps: Number(row.steps),
        positive: row.positive,
      })
      const fullPath = writeFixturePng(this.galleryOutputDir, row.file, {
        prompt,
        mtimeSeconds,
      })
      const stat = fs.statSync(fullPath)
      this.originalFileSnapshots.set(fullPath, {
        hash: hashFile(fullPath),
        mtimeMs: Math.trunc(stat.mtimeMs),
      })
    }
  },
)

Given('the gallery output folder is not configured', function () {
  delete process.env.COMFYUI_OUTPUT_DIR
})

Given(
  'the output gallery contains an Image Saver workflow image {string} with model {string}, sampler {string}, scheduler {string}, steps {int}, and prompt {string}',
  function (filename, model, sampler, scheduler, steps, positive) {
    const nowSec = Math.floor(Date.now() / 1000)
    writeFixturePng(this.galleryOutputDir, filename, {
      prompt: {
        '10': {
          class_type: 'UNet loader with Name (Image Saver)',
          inputs: { unet_name: model, weight_dtype: 'default' },
        },
        '11': {
          class_type: 'Sampler Selector (Image Saver)',
          inputs: { sampler_name: sampler },
        },
        '12': {
          class_type: 'Scheduler Selector (Image Saver)',
          inputs: { scheduler },
        },
        '13': {
          class_type: 'Int Literal (Image Saver)',
          inputs: { int: steps },
        },
        '14': {
          class_type: 'Cfg Literal (Image Saver)',
          inputs: { cfg: 4.5 },
        },
        '15': {
          class_type: 'PrimitiveInt',
          inputs: { value: 777 },
        },
        '16': {
          class_type: 'Width/Height Literal (Image Saver)',
          inputs: { size: 1024 },
        },
        '17': {
          class_type: 'Width/Height Literal (Image Saver)',
          inputs: { size: 768 },
        },
        '18': {
          class_type: 'PrimitiveStringMultiline',
          inputs: { value: positive },
        },
        '19': {
          class_type: 'CLIPTextEncode',
          inputs: { text: ['18', 0], clip: ['99', 0] },
        },
        '20': {
          class_type: 'CLIPTextEncode',
          inputs: { text: 'blurry, lowres', clip: ['99', 0] },
        },
        '21': {
          class_type: 'EmptyLatentImage',
          inputs: { width: ['16', 0], height: ['17', 0], batch_size: 1 },
        },
        '22': {
          class_type: 'KSampler',
          inputs: {
            model: ['10', 0],
            sampler_name: ['11', 0],
            scheduler: ['12', 0],
            steps: ['13', 0],
            cfg: ['14', 0],
            seed: ['15', 0],
            positive: ['19', 0],
            negative: ['20', 0],
            latent_image: ['21', 0],
          },
        },
      },
      mtimeSeconds: nowSec - 30,
    })
  },
)

Then(
  '{int} job is submitted to ComfyUI with model {string} and prompt {string}',
  async function (count, expectedModel, expectedPrompt) {
    await this.page.waitForFunction(
      () => document.body.innerText.includes('Queued 1 job'),
      undefined,
      { timeout: 10000 },
    )
    assert.equal(this.comfyScenario.submissions.length, count)
    const submitted = this.comfyScenario.submissions[0].payload.prompt
    const modelNode = Object.values(submitted).find(
      (n) => n._meta?.title === '$model_name',
    )
    const posNode = Object.values(submitted).find(
      (n) => n._meta?.title === '$positive',
    )
    assert.equal(modelNode?.inputs?.unet_name, expectedModel)
    assert.equal(posNode?.inputs?.string_b, expectedPrompt)
  },
)

Given(
  'the output gallery contains a valid Anima image, a non-Anima ComfyUI image, a plain PNG, and a corrupt PNG',
  function () {
    const nowSec = Math.floor(Date.now() / 1000)
    writeFixturePng(this.galleryOutputDir, 'valid-anima.png', {
      prompt: buildAnimaPrompt({ positive: 'clean anima' }),
      mtimeSeconds: nowSec - 40,
    })
    writeFixturePng(this.galleryOutputDir, 'standard-comfy.png', {
      prompt: {
        '1': {
          class_type: 'UNETLoader',
          inputs: { unet_name: 'model-a.sft' },
        },
        '2': {
          class_type: 'KSampler',
          inputs: {
            sampler_name: 'euler',
            scheduler: 'normal',
            steps: 20,
            cfg: 5,
            seed: 99,
          },
        },
      },
      mtimeSeconds: nowSec - 30,
    })
    writeFixturePng(this.galleryOutputDir, 'plain-image.png', {
      mtimeSeconds: nowSec - 20,
    })
    writeFixturePng(this.galleryOutputDir, 'corrupt-image.png', {
      rawBuffer: Buffer.from('not-a-valid-png-file'),
      mtimeSeconds: nowSec - 10,
    })
  },
)

Given(
  'the output gallery contains a valid image and a symlink pointing outside the output folder',
  function () {
    const nowSec = Math.floor(Date.now() / 1000)
    writeFixturePng(this.galleryOutputDir, 'inside.png', {
      prompt: buildAnimaPrompt({ positive: 'inside file' }),
      mtimeSeconds: nowSec - 20,
    })
    const outsideFile = path.join(this.galleryTempDir, 'outside-secret.png')
    fs.writeFileSync(outsideFile, buildSyntheticPng())
    fs.symlinkSync(
      outsideFile,
      path.join(this.galleryOutputDir, 'escaped-link.png'),
    )
  },
)

Then(
  'the gallery lists images in this order:',
  async function (expectedTable) {
    const expected = expectedTable.hashes().map((row) => row.file)
    const grid = this.page.locator('[aria-label="Gallery images"]')
    await grid.waitFor({ state: 'visible' })
    const buttons = grid.locator('button')

    await this.page.waitForFunction(
      (expectedAlts) => {
        const alts = Array.from(
          document.querySelectorAll('[aria-label="Gallery images"] button img'),
          (img) => img.getAttribute('alt'),
        )
        return (
          alts.length === expectedAlts.length &&
          alts.every((alt, idx) => alt === expectedAlts[idx])
        )
      },
      expected,
    )

    const actual = []
    const count = await buttons.count()
    for (let i = 0; i < count; i++) {
      const img = buttons.nth(i).locator('img')
      actual.push(await img.getAttribute('alt'))
    }
    assert.deepEqual(actual, expected)
  },
)

Then(
  'the gallery cards show only images with no visible metadata text',
  async function () {
    const buttons = this.page.locator('[aria-label="Gallery images"] button')
    const count = await buttons.count()
    assert.ok(count > 0, 'Expected at least one gallery card')
    for (let i = 0; i < count; i++) {
      const text = (await buttons.nth(i).innerText()).trim()
      assert.equal(text, '', `Expected pure image card without text, got "${text}"`)
    }
  },
)

Then(
  'the gallery thumbnail for {string} loads cleanly',
  async function (filename) {
    const img = this.page
      .locator('[aria-label="Gallery images"]')
      .getByRole('img', { name: filename, exact: true })
    await img.waitFor({ state: 'visible' })
    const loaded = await img.evaluate(async (el) => {
      await el.decode()
      return el.naturalWidth > 0 && el.naturalHeight > 0
    })
    assert.equal(loaded, true)
  },
)

When('I toggle the gallery sort order', async function () {
  const sortBtn = this.page
    .getByRole('button', { name: 'Newest first', exact: true })
    .or(this.page.getByRole('button', { name: 'Oldest first', exact: true }))
  await sortBtn.click()
})

Then('the original gallery PNG files remain unchanged on disk', function () {
  for (const [filePath, snapshot] of this.originalFileSnapshots.entries()) {
    assert.equal(hashFile(filePath), snapshot.hash)
    assert.equal(Math.trunc(fs.statSync(filePath).mtimeMs), snapshot.mtimeMs)
  }
})

Then('the gallery shows {string}', async function (text) {
  await this.page.getByText(text, { exact: true }).waitFor({ state: 'visible' })
})

When(
  '{string} is created and {string} is removed outside the app',
  function (addedFile, removedFile) {
    const nowSec = Math.floor(Date.now() / 1000) + 10
    writeFixturePng(this.galleryOutputDir, addedFile, {
      prompt: buildAnimaPrompt({ positive: 'External render' }),
      mtimeSeconds: nowSec,
    })
    fs.unlinkSync(path.join(this.galleryOutputDir, removedFile))
  },
)

When('I refresh the gallery', async function () {
  await this.page
    .getByRole('button', { name: 'Refresh', exact: true })
    .first()
    .click()
})

Then('the gallery shows the unconfigured folder notice', async function () {
  await this.page
    .getByText('Gallery folder not configured', { exact: true })
    .waitFor({ state: 'visible' })
})

When('I search the gallery for {string}', async function (text) {
  await this.page
    .getByRole('searchbox', { name: 'Search gallery', exact: true })
    .fill(text)
})

When(
  'I filter the gallery by {string} options {string} and {string}',
  async function (facet, first, second) {
    await this.page.getByRole('button', { name: /^Filters/ }).click()
    const dialog = this.page.getByRole('dialog', {
      name: 'Filter gallery',
      exact: true,
    })
    await dialog.waitFor({ state: 'visible' })
    const group = dialog.locator('fieldset').filter({
      has: this.page
        .locator('legend')
        .filter({ hasText: new RegExp(`^${facet} \\(`) }),
    })
    await group.getByRole('checkbox', { name: first, exact: true }).check()
    await group.getByRole('checkbox', { name: second, exact: true }).check()
    await dialog.getByRole('button', { name: 'Done', exact: true }).click()
    await dialog.waitFor({ state: 'hidden' })
  },
)

When('I clear the gallery filters', async function () {
  await this.page
    .getByRole('button', { name: 'Clear filters', exact: true })
    .first()
    .click()
})

When(
  'I select the creation-date preset {string} in the gallery filters',
  async function (presetLabel) {
    const dialog = await openFilterModal(this.page)
    await dialog
      .getByRole('button', { name: presetLabel, exact: true })
      .click()
    await closeFilterModal(dialog)
  },
)

Then(
  'the gallery filter modal shows {string} selected with populated date inputs',
  async function (presetLabel) {
    const dialog = await openFilterModal(this.page)
    const presetBtn = dialog.getByRole('button', {
      name: presetLabel,
      exact: true,
    })
    assert.equal(await presetBtn.getAttribute('aria-pressed'), 'true')
    const fromVal = await dialog.getByLabel('From', { exact: true }).inputValue()
    const toVal = await dialog.getByLabel('To', { exact: true }).inputValue()
    assert.match(fromVal, /^\d{4}-\d{2}-\d{2}$/)
    assert.match(toVal, /^\d{4}-\d{2}-\d{2}$/)
    await closeFilterModal(dialog)
  },
)

When(
  'I set the gallery creation-date {string} filter to {int} days ago',
  async function (fieldLabel, daysAgo) {
    const now = new Date()
    const target = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - daysAgo,
    )
    const dialog = await openFilterModal(this.page)
    await dialog
      .getByLabel(fieldLabel, { exact: true })
      .fill(formatLocalDate(target))
    await closeFilterModal(dialog)
  },
)

Then(
  'no creation-date preset is selected in the gallery filter modal',
  async function () {
    const dialog = await openFilterModal(this.page)
    for (const label of ['Any time', 'Today', 'Last 7 days', 'Last 30 days']) {
      const pressed = await dialog
        .getByRole('button', { name: label, exact: true })
        .getAttribute('aria-pressed')
      assert.equal(
        pressed,
        'false',
        `Expected preset "${label}" not to be pressed`,
      )
    }
    await closeFilterModal(dialog)
  },
)

When(
  'I set the gallery creation-date range from {string} to {string}',
  async function (fromDate, toDate) {
    const dialog = await openFilterModal(this.page)
    await dialog.getByLabel('From', { exact: true }).fill(fromDate)
    await dialog.getByLabel('To', { exact: true }).fill(toDate)
    await closeFilterModal(dialog)
  },
)

When(
  'I set the gallery creation-date range from {string} to {string} while keeping the filter modal open',
  async function (fromDate, toDate) {
    const dialog = await openFilterModal(this.page)
    await dialog.getByLabel('From', { exact: true }).fill(fromDate)
    await dialog.getByLabel('To', { exact: true }).fill(toDate)
  },
)

Then(
  'the gallery filter modal shows inverted date range guidance',
  async function () {
    const dialog = this.page.getByRole('dialog', {
      name: 'Filter gallery',
      exact: true,
    })
    await dialog
      .getByText('Start date must be on or before end date.', { exact: true })
      .waitFor({ state: 'visible' })
    await closeFilterModal(dialog)
  },
)

When(
  'I filter the gallery by {string} option {string} and creation-date preset {string}',
  async function (facet, option, presetLabel) {
    const dialog = await openFilterModal(this.page)
    const group = dialog.locator('fieldset').filter({
      has: this.page
        .locator('legend')
        .filter({ hasText: new RegExp(`^${facet} \\(`) }),
    })
    await group.getByRole('checkbox', { name: option, exact: true }).check()
    await dialog
      .getByRole('button', { name: presetLabel, exact: true })
      .click()
    await closeFilterModal(dialog)
  },
)

Then(
  'the gallery Filters button shows badge count {int}',
  async function (count) {
    const button = this.page.getByRole('button', { name: /^Filters/ })
    await button
      .getByText(String(count), { exact: true })
      .waitFor({ state: 'visible' })
  },
)

Then('the gallery Filters button shows no badge count', async function () {
  const button = this.page.getByRole('button', { name: /^Filters/ })
  assert.equal((await button.innerText()).trim(), 'Filters')
})

When(
  'I click {string} in the gallery filter modal',
  async function (buttonLabel) {
    const dialog = await openFilterModal(this.page)
    await dialog
      .getByRole('button', { name: buttonLabel, exact: true })
      .click()
    await closeFilterModal(dialog)
  },
)

When('I click the gallery image {string}', async function (filename) {
  await this.page
    .locator('[aria-label="Gallery images"] button')
    .filter({ has: this.page.getByRole('img', { name: filename, exact: true }) })
    .click()
})

Then(
  'the Builder axes are selected as {string}, {string}, and {string}',
  async function (model, sampler, scheduler) {
    await ensureBuilderTab(this.page)
    for (const [axis, expected] of [
      ['Models', model],
      ['Samplers', sampler],
      ['Schedulers', scheduler],
    ]) {
      const group = batchAxis(this.page, axis)
      assert.equal(await group.getByRole('checkbox', { checked: true }).count(), 1)
      assert.equal(
        await group
          .getByRole('checkbox', { name: expected, exact: true })
          .isChecked(),
        true,
      )
    }
  },
)

Then('the Builder shows {string}', async function (badgeText) {
  await ensureBuilderTab(this.page)
  await this.page
    .getByText(badgeText, { exact: true })
    .waitFor({ state: 'visible' })
})

Then(
  'I am asked to confirm replacing unsaved Builder edits',
  async function () {
    await this.page
      .getByText('Replace unsaved Builder edits?', { exact: true })
      .waitFor({ state: 'visible' })
  },
)

When('I cancel replacing Builder edits', async function () {
  await this.page.getByRole('button', { name: 'Cancel', exact: true }).click()
})

When('I confirm replacing Builder edits', async function () {
  await this.page
    .getByRole('button', { name: 'Replace edits', exact: true })
    .click()
})

Then('the Builder shows incompatible metadata guidance', async function () {
  await ensureBuilderTab(this.page)
  const alert = this.page.getByRole('status')
  await alert.waitFor({ state: 'visible' })
  await alert
    .getByText(/No ComfyUI workflow metadata embedded in this PNG/)
    .waitFor({ state: 'visible' })
  await alert
    .getByText(/Prompt Builder values were left unchanged/)
    .waitFor({ state: 'visible' })
})

Then(
  'the builder warns that {string} is not currently advertised by ComfyUI',
  async function (option) {
    await ensureBuilderTab(this.page)
    await this.page
      .getByText(
        new RegExp(`not currently advertised by ComfyUI:.*${option}`),
      )
      .waitFor({ state: 'visible' })
  },
)

When(
  'ComfyUI finishes job {int} and writes {string} into the output gallery',
  function (jobNumber, filename) {
    writeFixturePng(this.galleryOutputDir, filename, {
      prompt: buildAnimaPrompt({ positive: 'Fresh batch output' }),
      mtimeSeconds: Math.floor(Date.now() / 1000) + 5,
    })
    this.comfyScenario.history.set(fixturePromptId(jobNumber), {
      status: { status_str: 'success' },
      outputs: {
        '1': {
          images: [{ filename, subfolder: '', type: 'output' }],
        },
      },
    })
  },
)

Then(
  'requesting an invalid or traversal gallery asset identifier returns not found',
  async function () {
    for (const badId of [
      'not-a-valid-id',
      '..%2F..%2Fetc%2Fpasswd',
      '000000000000000000000000',
    ]) {
      const response = await this.page.request.get(
        new URL(`/api/gallery/${badId}`, this.appUrl).href,
      )
      assert.equal(response.status(), 404, `Expected 404 for ${badId}`)
    }
  },
)
