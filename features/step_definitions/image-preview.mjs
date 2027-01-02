import assert from 'node:assert/strict'
import { Given, Then, When } from '@cucumber/cucumber'
import {
  ensureBuilderTab,
  ensureImagePreviewTab,
  ensureJobsTab,
} from '../support/builder.mjs'
import { buildAnimaPrompt, writeFixturePng } from '../support/png-fixture.mjs'

Given(
  'the output gallery contains an Anima image {string} sized {int} by {int} with model {string} and prompt {string}',
  function (filename, width, height, model, positive) {
    const nowSec = Math.floor(Date.now() / 1000)
    const prompt = buildAnimaPrompt({
      model,
      width,
      height,
      positive,
    })
    writeFixturePng(this.galleryOutputDir, filename, {
      prompt,
      width,
      height,
      mtimeSeconds: nowSec - 60,
    })
  },
)

When('I switch to the {string} tab', async function (tabName) {
  if (tabName === 'Preview') {
    await ensureImagePreviewTab(this.page)
  } else if (tabName === 'Prompt') {
    await ensureBuilderTab(this.page)
  } else if (tabName === 'Jobs') {
    await ensureJobsTab(this.page)
  } else {
    throw new Error(`Unknown right-pane tab: ${tabName}`)
  }
})

Then(
  'the right pane tabs appear in order {string}, {string}, {string}',
  async function (first, second, third) {
    const tablist = this.page.getByRole('tablist', {
      name: 'Preview, Prompt, and Jobs pane',
    })
    const tabs = tablist.getByRole('tab')
    const texts = await tabs.allTextContents()
    assert.equal(texts.length, 3)
    assert.equal(texts[0].trim(), first)
    assert.equal(texts[1].trim(), second)
    assert.ok(
      texts[2].trim().startsWith(third),
      `Expected third tab to start with "${third}", got "${texts[2].trim()}"`,
    )
  },
)

Then('the {string} tab is active', async function (tabName) {
  const tab =
    tabName === 'Jobs'
      ? this.page.getByRole('tab', { name: /^Jobs/ })
      : this.page.getByRole('tab', { name: tabName, exact: true })
  assert.equal(await tab.getAttribute('aria-selected'), 'true')
})

Then('the image preview shows its empty state', async function () {
  const previewTab = this.page.getByRole('tab', {
    name: 'Preview',
    exact: true,
  })
  assert.equal(await previewTab.getAttribute('aria-selected'), 'true')
  await this.page
    .getByText('Select an image from the gallery to preview it.', {
      exact: true,
    })
    .waitFor({ state: 'visible' })
})

Then('the image preview shows {string}', async function (filename) {
  const previewTab = this.page.getByRole('tab', {
    name: 'Preview',
    exact: true,
  })
  assert.equal(await previewTab.getAttribute('aria-selected'), 'true')
  const trigger = this.page.getByRole('button', {
    name: `Inspect ${filename} at 1:1 full resolution`,
    exact: true,
  })
  await trigger.waitFor({ state: 'visible' })
  const img = trigger.locator('img')
  await img.evaluate((el) => el.decode())
  const ok = await img.evaluate(
    (el) => el.complete && el.naturalWidth > 0 && el.naturalHeight > 0,
  )
  assert.ok(ok, `Expected preview image for "${filename}" to decode cleanly`)
})

Then(
  'the image preview shows {string} sized {int} by {int} fitted inside the pane',
  async function (filename, width, height) {
    const previewTab = this.page.getByRole('tab', {
      name: 'Preview',
      exact: true,
    })
    assert.equal(await previewTab.getAttribute('aria-selected'), 'true')
    await this.page
      .getByText(`${width} × ${height}`, { exact: true })
      .waitFor({ state: 'visible' })

    const trigger = this.page.getByRole('button', {
      name: `Inspect ${filename} at 1:1 full resolution`,
      exact: true,
    })
    await trigger.waitFor({ state: 'visible' })
    const img = trigger.locator('img')
    await img.evaluate((el) => el.decode())

    const metrics = await trigger.evaluate((btn) => {
      const image = btn.querySelector('img')
      const btnRect = btn.getBoundingClientRect()
      const imgRect = image.getBoundingClientRect()
      return {
        btnW: btnRect.width,
        btnH: btnRect.height,
        imgW: imgRect.width,
        imgH: imgRect.height,
        naturalW: image.naturalWidth,
        naturalH: image.naturalHeight,
      }
    })

    assert.equal(metrics.naturalW, width)
    assert.equal(metrics.naturalH, height)
    assert.ok(
      metrics.imgW <= metrics.btnW + 1 && metrics.imgH <= metrics.btnH + 1,
      `Expected fitted image (${metrics.imgW}x${metrics.imgH}) to fit inside pane (${metrics.btnW}x${metrics.btnH})`,
    )
    const expectedRatio = width / height
    const actualRatio = metrics.imgW / metrics.imgH
    assert.ok(
      Math.abs(actualRatio - expectedRatio) < 0.05,
      `Expected aspect ratio ~${expectedRatio.toFixed(2)}, got ${actualRatio.toFixed(2)}`,
    )
  },
)

Then('no overwrite confirmation is shown', async function () {
  const count = await this.page
    .getByRole('dialog', { name: 'Replace unsaved Builder edits?' })
    .count()
  assert.equal(count, 0)
})

When(
  'I click {string} from the image preview',
  async function (buttonLabel) {
    await ensureImagePreviewTab(this.page)
    await this.page
      .getByRole('button', { name: buttonLabel, exact: true })
      .click()
  },
)

Then(
  '{string} is disabled with incompatible metadata explanation',
  async function (buttonLabel) {
    const previewTab = this.page.getByRole('tab', {
      name: 'Preview',
      exact: true,
    })
    assert.equal(await previewTab.getAttribute('aria-selected'), 'true')
    const button = this.page.getByRole('button', {
      name: buttonLabel,
      exact: true,
    })
    assert.ok(await button.isDisabled())
    await this.page
      .getByText(/No ComfyUI workflow metadata|cannot be loaded|could not be parsed/i)
      .first()
      .waitFor({ state: 'visible' })
  },
)

Then(
  'the image preview shows an unreadable image fallback without a lightbox trigger',
  async function () {
    const previewTab = this.page.getByRole('tab', {
      name: 'Preview',
      exact: true,
    })
    assert.equal(await previewTab.getAttribute('aria-selected'), 'true')
    await this.page
      .getByText('Image could not be displayed', { exact: true })
      .waitFor({ state: 'visible' })
    const triggers = await this.page
      .getByRole('button', { name: /at 1:1 full resolution/ })
      .count()
    assert.equal(triggers, 0)
  },
)

When(
  'I open the 1:1 full-resolution lightbox from the image preview',
  async function () {
    await ensureImagePreviewTab(this.page)
    await this.page
      .getByRole('button', { name: /at 1:1 full resolution/ })
      .click()
  },
)

Then('the 1:1 lightbox is open for {string}', async function (filename) {
  const dialog = this.page.getByRole('dialog', {
    name: `Full-resolution preview: ${filename}`,
    exact: true,
  })
  await dialog.waitFor({ state: 'visible' })
  const img = dialog.locator('img')
  await img.evaluate((el) => el.decode())
})

Then('the 1:1 lightbox is closed', async function () {
  await this.page
    .locator('[data-slot="image-lightbox"]')
    .waitFor({ state: 'detached' })
})

Then(
  'the 1:1 lightbox image renders at exact {int} by {int} pixels',
  async function (width, height) {
    const dialog = this.page.locator('[data-slot="image-lightbox"]')
    await dialog
      .getByText(`${width} × ${height}`, { exact: true })
      .waitFor({ state: 'visible' })
    const img = dialog.locator('img')
    await img.evaluate((el) => el.decode())
    const rect = await img.evaluate((el) => {
      const r = el.getBoundingClientRect()
      return {
        width: Math.round(r.width),
        height: Math.round(r.height),
      }
    })
    assert.equal(rect.width, width)
    assert.equal(rect.height, height)
  },
)

Then('the 1:1 lightbox starts scrolled toward the center', async function () {
  const viewport = this.page.locator('[data-slot="image-lightbox-viewport"]')
  await this.page.waitForFunction(() => {
    const el = document.querySelector('[data-slot="image-lightbox-viewport"]')
    return el && el.scrollLeft > 0 && el.scrollTop > 0
  })
  const scroll = await viewport.evaluate((el) => ({
    scrollLeft: el.scrollLeft,
    scrollTop: el.scrollTop,
    maxLeft: el.scrollWidth - el.clientWidth,
    maxTop: el.scrollHeight - el.clientHeight,
  }))
  assert.ok(
    Math.abs(scroll.scrollLeft - Math.floor(scroll.maxLeft / 2)) <= 2,
    `Expected centered scrollLeft near ${Math.floor(scroll.maxLeft / 2)}, got ${scroll.scrollLeft}`,
  )
  assert.ok(
    Math.abs(scroll.scrollTop - Math.floor(scroll.maxTop / 2)) <= 2,
    `Expected centered scrollTop near ${Math.floor(scroll.maxTop / 2)}, got ${scroll.scrollTop}`,
  )
  this.lightboxInitialScroll = scroll
})

When(
  'I drag to pan the 1:1 lightbox image by {int} horizontally and {int} vertically',
  async function (dx, dy) {
    const viewport = this.page.locator('[data-slot="image-lightbox-viewport"]')
    const box = await viewport.boundingBox()
    assert.ok(box)
    const startX = box.x + box.width / 2
    const startY = box.y + box.height / 2
    await this.page.mouse.move(startX, startY)
    await this.page.mouse.down()
    await this.page.mouse.move(startX - dx, startY - dy, { steps: 6 })
    await this.page.mouse.up()
  },
)

Then(
  'the 1:1 lightbox remains open and its scroll position changed',
  async function () {
    const dialog = this.page.locator('[data-slot="image-lightbox"]')
    assert.ok(await dialog.isVisible())
    const viewport = this.page.locator('[data-slot="image-lightbox-viewport"]')
    const after = await viewport.evaluate((el) => ({
      scrollLeft: el.scrollLeft,
      scrollTop: el.scrollTop,
    }))
    assert.notEqual(after.scrollLeft, this.lightboxInitialScroll.scrollLeft)
    assert.notEqual(after.scrollTop, this.lightboxInitialScroll.scrollTop)
  },
)

When('I press Escape to close the 1:1 lightbox', async function () {
  await this.page.keyboard.press('Escape')
})

When('I click the 1:1 lightbox close button', async function () {
  await this.page
    .getByRole('button', {
      name: 'Close full-resolution preview',
      exact: true,
    })
    .click()
})

When('I click the 1:1 lightbox backdrop outside the image', async function () {
  const viewport = this.page.locator('[data-slot="image-lightbox-viewport"]')
  const box = await viewport.boundingBox()
  assert.ok(box)
  await this.page.mouse.click(box.x + 12, box.y + box.height - 12)
})

When('I click directly on the 1:1 lightbox image', async function () {
  const img = this.page.locator('[data-slot="image-lightbox"] img')
  const box = await img.boundingBox()
  assert.ok(box)
  const viewport = this.page.locator('[data-slot="image-lightbox-viewport"]')
  const vpBox = await viewport.boundingBox()
  assert.ok(vpBox)
  const clickX = Math.max(vpBox.x + 10, Math.min(vpBox.x + vpBox.width - 10, box.x + box.width / 2))
  const clickY = Math.max(vpBox.y + 10, Math.min(vpBox.y + vpBox.height - 10, box.y + box.height / 2))
  await this.page.mouse.click(clickX, clickY)
})

Then('focus returns to the preview image trigger', async function () {
  const isFocused = await this.page.evaluate(() => {
    const active = document.activeElement
    return Boolean(
      active &&
        active.tagName === 'BUTTON' &&
        active.getAttribute('aria-label')?.includes('at 1:1 full resolution'),
    )
  })
  assert.ok(isFocused, 'Expected focus to return to the preview image trigger')
})
