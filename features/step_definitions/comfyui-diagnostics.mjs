import assert from 'node:assert/strict'
import { Given, Then, When } from '@cucumber/cucumber'
import { openAppPage } from '../support/app-page.mjs'

/** Read choices with their displayed categories, without depending on list order. */
async function readDisplayedOptions(page) {
  const options = page.getByText('Models:', { exact: true }).locator('..')
  await options.waitFor({ state: 'visible' })
  const entries = await options.locator(':scope > div').allTextContents()

  let category
  const choices = []
  for (const entry of entries) {
    if (entry.endsWith(':')) {
      category = entry.slice(0, -1)
    } else {
      choices.push(`${category}: ${entry}`)
    }
  }
  return choices.sort()
}

Given('I open the ComfyUI diagnostics page', async function () {
  await openAppPage(this.page, this.appUrl, '/test-comfy')
})

Then(
  'the system stats show version {string} and device {string}',
  async function (version, device) {
    const stats = this.page.getByText(/^System Stats:/)
    await stats.waitFor({ state: 'visible' })
    const displayed = await stats.innerText()
    assert.ok(
      displayed.includes(version),
      `Expected stats to include ${version}`,
    )
    assert.ok(displayed.includes(device), `Expected stats to include ${device}`)
  },
)

Then('the diagnostics list these available choices:', async function (table) {
  const expected = table
    .hashes()
    .map(({ category, choice }) => `${category}: ${choice}`)
    .sort()
  assert.deepEqual(await readDisplayedOptions(this.page), expected)
})

When('I queue the sample workflow', async function () {
  // Wait for the UI request to finish, not for a console message.
  const [response] = await Promise.all([
    this.page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).origin === this.appUrl,
    ),
    this.page
      .getByRole('button', { name: 'Queue workflow', exact: true })
      .click(),
  ])
  assert.ok(response.ok(), 'The diagnostic submission should succeed')
})
