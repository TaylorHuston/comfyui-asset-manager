import { fileURLToPath } from 'node:url'
import {
  After,
  AfterAll,
  Before,
  BeforeAll,
  setDefaultTimeout,
} from '@cucumber/cucumber'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import tailwindcss from '@tailwindcss/vite'
import viteReact from '@vitejs/plugin-react'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { startFakeComfyUI } from './fake-comfyui.mjs'

const fixturePath = fileURLToPath(
  new URL('../fixtures/anima-template.json', import.meta.url),
)
const appRoot = fileURLToPath(new URL('../../', import.meta.url))
const originalComfyUrl = process.env.COMFYUI_API_URL

let app
let appUrl
let browser
let fakeComfyUI

setDefaultTimeout(20_000)

BeforeAll({ timeout: 90_000 }, async function () {
  fakeComfyUI = await startFakeComfyUI()
  process.env.COMFYUI_API_URL = fakeComfyUI.url

  // Run the real routes and server functions without loading the normal
  // config (including Nitro's dotenv loading) or the ignored workflow.
  app = await createServer({
    root: appRoot,
    configFile: false,
    envDir: false,
    resolve: {
      tsconfigPaths: true,
      alias: {
        '../workflows/anima-base-template.json': fixturePath,
      },
    },
    plugins: [tailwindcss(), tanstackStart(), viteReact()],
    server: { host: '127.0.0.1', port: 0 },
  })
  await app.listen()
  const address = app.httpServer.address()
  appUrl = `http://127.0.0.1:${address.port}`
  browser = await chromium.launch()
})

Before(async function () {
  this.appUrl = appUrl
  this.comfyScenario = fakeComfyUI.startScenario()
  this.context = await browser.newContext({ serviceWorkers: 'block' })
  await this.context.route('**/*', (route) => {
    const origin = new URL(route.request().url()).origin
    return origin === appUrl || origin === fakeComfyUI.url
      ? route.continue()
      : route.abort()
  })
  this.page = await this.context.newPage()
  this.page.setDefaultTimeout(10_000)
})

After(async function () {
  await this.context?.close()
})

AfterAll(async function () {
  try {
    await browser?.close()
  } finally {
    try {
      await app?.close()
    } finally {
      if (originalComfyUrl === undefined) delete process.env.COMFYUI_API_URL
      else process.env.COMFYUI_API_URL = originalComfyUrl
      await fakeComfyUI?.close()
    }
  }
})
