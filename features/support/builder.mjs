/** Ensure the Preview tab is active in the right pane. */
export async function ensureImagePreviewTab(page) {
  const tab = page.getByRole('tab', { name: 'Preview', exact: true })
  if ((await tab.getAttribute('aria-selected')) !== 'true') {
    await tab.click()
  }
}

/** Ensure the Prompt tab is active in the right pane. */
export async function ensureBuilderTab(page) {
  const tab = page.getByRole('tab', { name: 'Prompt', exact: true })
  if ((await tab.getAttribute('aria-selected')) !== 'true') {
    await tab.click()
  }
}

/** Ensure the Jobs tab is active in the right pane. */
export async function ensureJobsTab(page) {
  const tab = page.getByRole('tab', { name: /^Jobs/ })
  if ((await tab.getAttribute('aria-selected')) !== 'true') {
    await tab.click()
  }
}

export const ensurePreviewTab = ensureJobsTab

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
  const previewTab = page.getByRole('tab', { name: 'Preview', exact: true })
  const promptTab = page.getByRole('tab', { name: 'Prompt', exact: true })
  const jobsTab = page.getByRole('tab', { name: /^Jobs/ })

  const wasPreviewActive =
    (await previewTab.getAttribute('aria-selected')) === 'true'
  const wasPromptActive =
    (await promptTab.getAttribute('aria-selected')) === 'true'
  const wasJobsActive =
    (await jobsTab.getAttribute('aria-selected')) === 'true'

  if (!wasJobsActive) {
    await jobsTab.click()
  }
  const preview = page.locator('form pre')
  await preview.waitFor({ state: 'visible' })
  const parsed = JSON.parse(await preview.innerText())
  if (wasPromptActive) {
    await promptTab.click()
  } else if (wasPreviewActive) {
    await previewTab.click()
  }
  return parsed
}
