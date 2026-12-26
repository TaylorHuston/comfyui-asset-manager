import assert from 'node:assert/strict'

/** Open an app route and wait for the client shell to be interactive. */
export async function openAppPage(page, appUrl, path) {
  const response = await page.goto(new URL(path, appUrl).href)
  assert.ok(response?.ok(), `The app page ${path} should load`)
  // The devtools trigger mounts on the client after React hydrates the shell.
  await page.getByRole('button', { name: 'Open TanStack Devtools' }).waitFor()
}
