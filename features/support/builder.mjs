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
  await batchAxis(page, axis)
    .getByRole('checkbox', { name: option, exact: true })
    .check()
}

/** Read the batch shown to the user, not the batch expansion helper. */
export async function readPreview(page) {
  const preview = page.locator('form pre')
  await preview.waitFor({ state: 'visible' })
  return JSON.parse(await preview.innerText())
}
