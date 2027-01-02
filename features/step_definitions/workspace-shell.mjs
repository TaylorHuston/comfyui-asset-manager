import assert from 'node:assert/strict'
import { Given, Then, When } from '@cucumber/cucumber'
import { openAppPage } from '../support/app-page.mjs'
import { batchAxis, ensureBuilderTab } from '../support/builder.mjs'

When('I open the application root', async function () {
  await openAppPage(this.page, this.appUrl, '/')
})

Then('I am in the Anima builder workspace', async function () {
  const url = new URL(this.page.url())
  assert.equal(url.pathname, '/build-prompt')
  await this.page
    .getByRole('tab', { name: /^Gallery/ })
    .waitFor({ state: 'visible' })
  await this.page
    .getByRole('tab', { name: 'Prompt Builder', exact: true })
    .waitFor({ state: 'visible' })
  await this.page
    .getByRole('tab', { name: /^Preview & Results/ })
    .waitFor({ state: 'visible' })
})

Then(
  'the workspace navigation lists only {string} and {string}',
  async function (first, second) {
    const topNavLinks = await this.page
      .getByRole('navigation', { name: 'Workspace navigation' })
      .getByRole('link')
      .allTextContents()
    assert.deepEqual(
      topNavLinks.map((text) => text.trim()),
      [first, second],
    )

    const sidebarLinks = await this.page
      .getByRole('navigation', { name: 'Primary views' })
      .getByRole('link')
      .allTextContents()
    assert.deepEqual(
      sidebarLinks.map((text) => text.trim()),
      [first, second],
    )
  },
)

Then(
  '{string} is marked active in both navigation surfaces',
  async function (label) {
    const topNavLink = this.page
      .getByRole('navigation', { name: 'Workspace navigation' })
      .getByRole('link', { name: label, exact: true })
    assert.equal(await topNavLink.getAttribute('aria-current'), 'page')

    const sidebarLink = this.page
      .getByRole('navigation', { name: 'Primary views' })
      .getByRole('link', { name: label, exact: true })
    assert.equal(await sidebarLink.getAttribute('aria-current'), 'page')
  },
)

When(
  'I navigate to {string} from the top navigation bar',
  async function (destination) {
    await this.page
      .getByRole('navigation', { name: 'Workspace navigation' })
      .getByRole('link', { name: destination, exact: true })
      .click()
  },
)

When(
  'I navigate to {string} from the workspace navigation',
  async function (destination) {
    await this.page
      .getByRole('navigation', { name: 'Primary views' })
      .getByRole('link', { name: destination, exact: true })
      .click()
  },
)

Then('each batch axis exposes its accessible group name', async function () {
  for (const axis of ['Models', 'Samplers', 'Schedulers']) {
    const group = this.page.getByRole('group', {
      name: new RegExp(`^${axis} \\(`),
    })
    await group.waitFor({ state: 'visible' })
  }
})

When('I maximize the {string} pane', async function (paneLabel) {
  await this.page
    .getByRole('button', { name: `Maximize ${paneLabel}`, exact: true })
    .click()
})

When('I restore the split workspace panes', async function () {
  await this.page
    .getByRole('button', { name: /^Restore / })
    .click()
})

Then(
  '{string} still has the value {string}',
  async function (field, expectedValue) {
    await ensureBuilderTab(this.page)
    const control = this.page
      .getByRole('textbox', { name: field, exact: true })
      .or(this.page.getByRole('spinbutton', { name: field, exact: true }))
    assert.equal(await control.inputValue(), expectedValue)
  },
)

Then('{string} still includes {string}', async function (axis, option) {
  await ensureBuilderTab(this.page)
  const checked = await batchAxis(this.page, axis)
    .getByRole('checkbox', { name: option, exact: true })
    .isChecked()
  assert.ok(checked, `Expected ${axis} to still include ${option}`)
})

When('I press Enter in the {string} field', async function (field) {
  const input = this.page.getByRole('textbox', { name: field, exact: true })
  await input.focus()
  await input.press('Enter')
})

Then(
  'the sidebar summary shows {int} planned jobs and {string} results',
  async function (planned, resultsText) {
    const sidebar = this.page.getByRole('complementary', {
      name: 'Workspace sidebar',
    })
    await sidebar
      .getByText(String(planned), { exact: true })
      .waitFor({ state: 'visible' })
    await sidebar
      .getByText(resultsText, { exact: true })
      .waitFor({ state: 'visible' })
  },
)

When('I collapse the desktop sidebar', async function () {
  await this.page
    .getByRole('button', { name: 'Collapse sidebar', exact: true })
    .click()
  await this.page
    .getByRole('button', { name: 'Expand sidebar', exact: true })
    .waitFor({ state: 'visible' })
})

Then('the desktop sidebar remains collapsed', async function () {
  await this.page
    .getByRole('button', { name: 'Expand sidebar', exact: true })
    .waitFor({ state: 'visible' })
})

When('I expand the desktop sidebar', async function () {
  await this.page
    .getByRole('button', { name: 'Expand sidebar', exact: true })
    .click()
  await this.page
    .getByRole('button', { name: 'Collapse sidebar', exact: true })
    .waitFor({ state: 'visible' })
})

Given('a narrow mobile viewport', async function () {
  await this.page.setViewportSize({ width: 375, height: 812 })
})

Then('the page has no horizontal overflow', async function () {
  const overflow = await this.page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  )
  assert.ok(
    overflow <= 0,
    `Expected no horizontal overflow, got ${overflow}px`,
  )
})

When(
  'I switch to the {string} pane on mobile',
  async function (paneLabel) {
    await this.page
      .getByRole('button', { name: `Show ${paneLabel}`, exact: true })
      .click()
  },
)

When('I click the {string} button', async function (label) {
  await this.page.getByRole('button', { name: label, exact: true }).click()
})

Then(
  'the submission rejection is visible in the active builder pane',
  async function () {
    const alert = this.page.getByRole('alert')
    await alert.waitFor({ state: 'visible' })
    const text = await alert.innerText()
    assert.match(text, /Error: .*Fixture rejected the job/)
  },
)

When(
  'I open the mobile sidebar drawer and navigate to {string}',
  async function (destination) {
    await this.page
      .getByRole('button', { name: 'Sidebar', exact: true })
      .click()
    await this.page
      .getByRole('navigation', { name: 'Primary views' })
      .getByRole('link', { name: destination, exact: true })
      .click()
  },
)

Given('ComfyUI is unavailable for read-only lookups', function () {
  this.comfyScenario.failReadOnly = true
})

When('I open the Builder route while ComfyUI is unavailable', async function () {
  await this.page.goto(new URL('/build-prompt', this.appUrl).href)
  await this.page
    .getByRole('button', { name: 'Open TanStack Devtools' })
    .waitFor()
})

Then(
  'I see the workspace error view inside the shared shell',
  async function () {
    await this.page
      .getByText('Unable to load workspace', { exact: true })
      .waitFor({ state: 'visible' })
    const topNavLinks = await this.page
      .getByRole('navigation', { name: 'Workspace navigation' })
      .getByRole('link')
      .allTextContents()
    assert.deepEqual(
      topNavLinks.map((text) => text.trim()),
      ['Builder', 'Diagnostics'],
    )
    await this.page
      .getByRole('button', { name: 'Try again', exact: true })
      .waitFor({ state: 'visible' })
  },
)

When('I visit the retired About route', async function () {
  await this.page.goto(new URL('/about', this.appUrl).href)
  await this.page
    .getByRole('button', { name: 'Open TanStack Devtools' })
    .waitFor()
})

Then(
  'I see the workspace not-found view with a link back to the Builder',
  async function () {
    await this.page
      .getByText('Page not found', { exact: true })
      .waitFor({ state: 'visible' })
    const builderLink = this.page.getByRole('link', {
      name: 'Open Builder',
      exact: true,
    })
    await builderLink.waitFor({ state: 'visible' })
    assert.equal(await builderLink.getAttribute('href'), '/build-prompt')
    const topNavLinks = await this.page
      .getByRole('navigation', { name: 'Workspace navigation' })
      .getByRole('link')
      .allTextContents()
    assert.deepEqual(
      topNavLinks.map((text) => text.trim()),
      ['Builder', 'Diagnostics'],
    )
  },
)

Given(
  'my browser prefers dark mode and has the legacy auto theme preference stored',
  async function () {
    await this.page.emulateMedia({ colorScheme: 'dark' })
    await this.page.addInitScript(() => {
      if (!window.sessionStorage.getItem('bdd-legacy-theme-seeded')) {
        window.localStorage.setItem('theme', 'auto')
        window.sessionStorage.setItem('bdd-legacy-theme-seeded', '1')
      }
    })
  },
)

Then(
  'the page resolves dark mode from the legacy auto preference',
  async function () {
    const state = await this.page.evaluate(() => ({
      isDark: document.documentElement.classList.contains('dark'),
      isLight: document.documentElement.classList.contains('light'),
    }))
    assert.deepEqual(state, { isDark: true, isLight: false })
  },
)

Then(
  'the Appearance dialog defaults to System mode, Blue accent, and Neutral sidebar',
  async function () {
    await this.page
      .getByRole('button', { name: 'Appearance', exact: true })
      .click()
    assert.equal(
      await this.page
        .getByRole('button', { name: 'System', exact: true })
        .getAttribute('aria-pressed'),
      'true',
    )
    assert.equal(
      await this.page
        .getByRole('button', { name: 'Blue', exact: true })
        .getAttribute('aria-pressed'),
      'true',
    )
    assert.equal(
      await this.page
        .getByRole('group', { name: 'Sidebar style' })
        .getByRole('button', { name: /^Neutral/ })
        .getAttribute('aria-pressed'),
      'true',
    )
  },
)

Then(
  'the Appearance dialog remains scrollable within a short viewport',
  async function () {
    const originalSize = this.page.viewportSize()
    await this.page.setViewportSize({ width: 375, height: 420 })
    const metrics = await this.page.evaluate(() => {
      const dialog = document.querySelector('[data-slot="dialog-content"]')
      if (!dialog) return null
      const rect = dialog.getBoundingClientRect()
      const style = window.getComputedStyle(dialog)
      return {
        fitsViewport: rect.height <= window.innerHeight,
        overflowY: style.overflowY,
      }
    })
    assert.ok(metrics, 'Expected dialog content element')
    assert.equal(metrics.fitsViewport, true)
    assert.ok(
      metrics.overflowY === 'auto' || metrics.overflowY === 'scroll',
      `Expected scrollable dialog overflowY, got ${metrics.overflowY}`,
    )
    if (originalSize) {
      await this.page.setViewportSize(originalSize)
    }
  },
)

When(
  'I select Dark mode, Violet accent, and Accent sidebar in the Appearance dialog',
  async function () {
    await this.page.getByRole('button', { name: 'Dark', exact: true }).click()
    await this.page.getByRole('button', { name: 'Violet', exact: true }).click()
    await this.page.getByRole('button', { name: /^Accent/ }).click()
    await this.page.keyboard.press('Escape')
  },
)

When('the OS color scheme switches to light before reload', async function () {
  await this.page.emulateMedia({ colorScheme: 'light' })
})

When('I reload the workspace', async function () {
  await this.page.reload()
  await this.page
    .getByRole('button', { name: 'Open TanStack Devtools' })
    .waitFor()
})

Then(
  'Dark mode, Violet accent, and Accent sidebar remain active',
  async function () {
    const state = await this.page.evaluate(() => ({
      isDark: document.documentElement.classList.contains('dark'),
      accent: document.documentElement.dataset.accent,
      sidebarStyle: document.documentElement.dataset.sidebarStyle,
    }))
    assert.deepEqual(state, {
      isDark: true,
      accent: 'violet',
      sidebarStyle: 'accent',
    })
    await this.page
      .getByRole('button', { name: 'Appearance', exact: true })
      .click()
    assert.equal(
      await this.page
        .getByRole('button', { name: 'Dark', exact: true })
        .getAttribute('aria-pressed'),
      'true',
    )
    await this.page.keyboard.press('Escape')
  },
)
