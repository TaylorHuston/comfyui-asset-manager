import { createServerFn } from '@tanstack/react-start'
import template from '../workflows/anima-base-template.json'
import type { AnimaOverrides, ComfyImage, ComfyPrompt } from '../types'
import { ANIMA_BASIC_BINDINGS } from '../types'
import { applyOverrides } from '../lib/prompt-utils'

/**
 * Read the configured ComfyUI target from the server environment.
 *
 * @returns The base URL in COMFYUI_API_URL.
 * @throws {Error} No ComfyUI base URL is configured.
 */
const getBaseUrl = () => {
  const apiUrl = process.env.COMFYUI_API_URL
  if (!apiUrl) throw new Error('COMFYUI_API_URL is not set')
  return apiUrl
}

/**
 * Fetch and decode a JSON response from ComfyUI.
 *
 * @param path The endpoint path to resolve against the base URL.
 * @param apiUrl The configured ComfyUI base URL.
 * @returns The decoded response body.
 * @throws {Error} The response is not successful, or the request or JSON parsing fails.
 */
async function fetchJson(path: string, apiUrl: string) {
  const res = await fetch(new URL(path, apiUrl))
  if (!res.ok)
    throw new Error(`${path} returned HTTP ${res.status}: ${await res.text()}`)
  return res.json()
}

/**
 * Load builder choices from ComfyUI's UNETLoader and KSampler definitions.
 *
 * @returns The ComfyUI base URL and available models, samplers, and schedulers.
 * An option list is empty if the corresponding definition is absent.
 * @throws {Error} The ComfyUI target is not configured or either lookup fails.
 */
export const getComfyDetailsFn = createServerFn({ method: 'GET' }).handler(
  async () => {
    const apiUrl = getBaseUrl()

    const [unetData, ksamplerData] = await Promise.all([
      fetchJson('/object_info/UNETLoader', apiUrl),
      fetchJson('/object_info/KSampler', apiUrl),
    ])

    return {
      baseUrl: apiUrl,
      models: (unetData?.UNETLoader?.input?.required?.unet_name?.[0] ??
        []) as string[],
      samplers: (ksamplerData?.KSampler?.input?.required?.sampler_name?.[0] ??
        []) as string[],
      schedulers: (ksamplerData?.KSampler?.input?.required?.scheduler?.[0] ??
        []) as string[],
    }
  },
)

type SubmitPromptInput = AnimaOverrides & {
  sourceAssetId?: string
}

/**
 * Queue one Anima workflow in ComfyUI, not just its positive or negative text.
 *
 * @param request The server-function request. Its data holds the template
 * overrides and optional sourceAssetId; supplied positive and negative prompt
 * text is trimmed.
 * @returns The prompt_id for the queued workflow.
 * @throws {Error} The overrides cannot be applied, ComfyUI is not configured,
 * or submission fails.
 */
export const submitPromptFn = createServerFn({ method: 'POST' })
  .validator((payload: SubmitPromptInput) => {
    // This check only validates the outer shape, not individual fields.
    if (Object.prototype.toString.call(payload) !== '[object Object]') {
      throw new Error('Expected an overrides object')
    }
    return payload
  })
  .handler(async ({ data }) => {
    const apiUrl = getBaseUrl()
    const { sourceAssetId, ...overrides } = data

    const normalized: AnimaOverrides = { ...overrides }
    if (normalized.positive !== undefined) {
      normalized.positive = normalized.positive.trim()
    }
    if (normalized.negative !== undefined) {
      normalized.negative = normalized.negative.trim()
    }

    let baseGraph: ComfyPrompt = template
    if (sourceAssetId) {
      const [
        { default: fs },
        { resolveAssetFile },
        { extractPromptGraphFromPng, hasAnimaTemplateBindings },
      ] = await Promise.all([
        import('node:fs'),
        import('./gallery-db'),
        import('../lib/png-metadata'),
      ])
      const resolved = resolveAssetFile(sourceAssetId)
      if (resolved) {
        const embedded = extractPromptGraphFromPng(
          fs.readFileSync(resolved.filePath),
        )
        if (embedded && hasAnimaTemplateBindings(embedded)) {
          baseGraph = embedded
        }
      }
    }

    const prompt = applyOverrides(baseGraph, ANIMA_BASIC_BINDINGS, normalized)

    const response = await fetch(new URL('/prompt', apiUrl), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt }),
    })

    if (!response.ok) {
      throw new Error(
        `ComfyUI returned HTTP ${response.status}: ${await response.text()}`,
      )
    }
    return response.json() as Promise<{ prompt_id: string }>
  })

/**
 * Look up a queued workflow in ComfyUI history without changing the queue.
 *
 * @param request The server-function request. Its data is the prompt ID.
 * @returns The job state and all image references listed in its history entry.
 * No entry yet means pending; an explicit ComfyUI error status means error.
 * @throws {Error} The ID is empty or invalid, ComfyUI is not configured, or
 * the lookup fails.
 */
export const checkPromptStatusFn = createServerFn({ method: 'GET' })
  .validator((data: string) => {
    if (!data || typeof data !== 'string') {
      throw new Error('Expected a prompt ID string')
    }
    return data
  })
  .handler(async ({ data: promptId }) => {
    const apiUrl = getBaseUrl()

    const history = (await fetchJson(
      `/history/${encodeURIComponent(promptId)}`,
      apiUrl,
    )) as Partial<
      Record<
        string,
        {
          status?: { status_str?: string }
          outputs?: Record<string, { images?: ComfyImage[] }>
        }
      >
    >

    const entry = history[promptId]
    if (!entry) return { state: 'pending' as const, images: [] as ComfyImage[] }

    const images = Object.values(entry.outputs ?? {}).flatMap(
      (out) => out.images ?? [],
    )
    const state =
      entry.status?.status_str === 'error'
        ? ('error' as const)
        : ('done' as const)
    return { state, images }
  })
