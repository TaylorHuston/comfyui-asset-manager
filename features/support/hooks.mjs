import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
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
const originalOutputDir = process.env.COMFYUI_OUTPUT_DIR
const originalGalleryDbPath = process.env.COMFYUI_GALLERY_DB_PATH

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

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cam-bdd-'))
  const outputDir = path.join(tempDir, 'outputs')
  const dbPath = path.join(tempDir, 'gallery.sqlite')
  fs.mkdirSync(outputDir, { recursive: true })

  this.galleryTempDir = tempDir
  this.galleryOutputDir = outputDir
  this.galleryDbPath = dbPath
  process.env.COMFYUI_OUTPUT_DIR = outputDir
  process.env.COMFYUI_GALLERY_DB_PATH = dbPath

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
  if (this.galleryTempDir) {
    fs.rmSync(this.galleryTempDir, { recursive: true, force: true })
  }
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
      if (originalOutputDir === undefined) delete process.env.COMFYUI_OUTPUT_DIR
      else process.env.COMFYUI_OUTPUT_DIR = originalOutputDir
      if (originalGalleryDbPath === undefined) {
        delete process.env.COMFYUI_GALLERY_DB_PATH
      } else {
        process.env.COMFYUI_GALLERY_DB_PATH = originalGalleryDbPath
      }
      await fakeComfyUI?.close()
    }
  }
})
