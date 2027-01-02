/** Ensure the Prompt Builder tab is active in the right pane. */
export async function ensureBuilderTab(page) {
  const tab = page.getByRole('tab', { name: 'Prompt Builder', exact: true })
  if ((await tab.getAttribute('aria-selected')) !== 'true') {
    await tab.click()
  }
}

/** Ensure the Preview & Results tab is active in the right pane. */
export async function ensurePreviewTab(page) {
  const tab = page.getByRole('tab', { name: /^Preview & Results/ })
  if ((await tab.getAttribute('aria-selected')) !== 'true') {
    await tab.click()
  }
}

/** Find a batch axis by its visible legend, not by page position. */
export function batchAxis(page, label) {
  return page.locator('fieldset').filter({
    has: page
      .locator('legend')
      .filter({ hasText: new RegExp(`^${label} \\(`) }),
  })
}

/** Check one option in the given batch axis. */
export async function selectOption(page, axis, option) {
  await ensureBuilderTab(page)
  await batchAxis(page, axis)
    .getByRole('checkbox', { name: option, exact: true })
    .check()
}

/** Read the batch shown to the user, not the batch expansion helper. */
export async function readPreview(page) {
  const previewTab = page.getByRole('tab', { name: /^Preview & Results/ })
  const wasPreviewActive =
    (await previewTab.getAttribute('aria-selected')) === 'true'
  if (!wasPreviewActive) {
    await previewTab.click()
  }
  const preview = page.locator('form pre')
  await preview.waitFor({ state: 'visible' })
  const parsed = JSON.parse(await preview.innerText())
  if (!wasPreviewActive) {
    await ensureBuilderTab(page)
  }
  return parsed
}
