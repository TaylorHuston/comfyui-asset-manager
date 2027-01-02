import assert from 'node:assert/strict'
import { Given, Then, When } from '@cucumber/cucumber'
import { openAppPage } from '../support/app-page.mjs'
import { batchAxis } from '../support/builder.mjs'

When('I open the application root', async function () {
  await openAppPage(this.page, this.appUrl, '/')
})

Then('I am in the Anima builder workspace', async function () {
  const url = new URL(this.page.url())
  assert.equal(url.pathname, '/build-prompt')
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
      .getByRole('button')
      .or(
        this.page
          .getByRole('navigation', { name: 'Workspace navigation' })
          .getByRole('link'),
      )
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

When(
  'I navigate to {string} from the workspace navigation',
  async function (destination) {
    await this.page
      .getByRole('navigation', { name: 'Primary views' })
      .getByRole('link', { name: destination, exact: true })
      .click()
  },
)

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
    const control = this.page
      .getByRole('textbox', { name: field, exact: true })
      .or(this.page.getByRole('spinbutton', { name: field, exact: true }))
    assert.equal(await control.inputValue(), expectedValue)
  },
)

Then('{string} still includes {string}', async function (axis, option) {
  const checked = await batchAxis(this.page, axis)
    .getByRole('checkbox', { name: option, exact: true })
    .isChecked()
  assert.ok(checked, `Expected ${axis} to still include ${option}`)
})

When('I visit the retired About route', async function () {
  await this.page.goto(new URL('/about', this.appUrl).href)
  await this.page.getByRole('button', { name: 'Open TanStack Devtools' }).waitFor()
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
  },
)

Given('my browser has the legacy auto theme preference stored', async function () {
  await this.page.addInitScript(() => {
    if (!window.sessionStorage.getItem('bdd-legacy-theme-seeded')) {
      window.localStorage.setItem('theme', 'auto')
      window.sessionStorage.setItem('bdd-legacy-theme-seeded', '1')
    }
  })
})

Then('the page resolves a light or dark color scheme cleanly', async function () {
  const hasMode = await this.page.evaluate(() => {
    const cls = document.documentElement.classList
    return cls.contains('light') || cls.contains('dark')
  })
  assert.ok(hasMode, 'Expected html element to have light or dark class')
})

When(
  'I open the Appearance dialog and select Dark mode, Violet accent, and Accent sidebar',
  async function () {
    await this.page
      .getByRole('button', { name: 'Appearance', exact: true })
      .click()
    await this.page.getByRole('button', { name: 'Dark', exact: true }).click()
    await this.page.getByRole('button', { name: 'Violet', exact: true }).click()
    await this.page
      .getByRole('button', { name: /^Accent/ })
      .click()
    await this.page.keyboard.press('Escape')
  },
)

When('I reload the workspace', async function () {
  await this.page.reload()
  await this.page.getByRole('button', { name: 'Open TanStack Devtools' }).waitFor()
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
  },
)
