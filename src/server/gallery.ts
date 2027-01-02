import { createServerFn } from '@tanstack/react-start'
import type { GalleryQuery } from '../types'

type GalleryRequestInput = GalleryQuery & {
  rescan?: boolean
}

function validateGalleryInput(input: GalleryRequestInput | undefined) {
  if (input === undefined) return {}
  if (Object.prototype.toString.call(input) !== '[object Object]') {
    throw new Error('Expected a gallery query object')
  }
  return input
}

/** Load indexed gallery images, scanning automatically on first access or when rescan is requested. */
export const getGalleryFn = createServerFn({ method: 'GET' })
  .validator(validateGalleryInput)
  .handler(async ({ data }) => {
    const { queryGallery } = await import('./gallery-db')
    const { rescan, ...query } = data
    return queryGallery(query, { rescan: Boolean(rescan) })
  })

/** Force a read-only rescan of COMFYUI_OUTPUT_DIR and return the refreshed gallery page. */
export const rescanGalleryFn = createServerFn({ method: 'POST' })
  .validator(validateGalleryInput)
  .handler(async ({ data }) => {
    const { queryGallery } = await import('./gallery-db')
    const { rescan: _ignored, ...query } = data
    return queryGallery(query, { rescan: true })
  })
