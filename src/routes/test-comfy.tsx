import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import workflow from '../workflows/anima-base-template.json'

/**
 * Read the configured ComfyUI server's diagnostic system statistics.
 *
 * @returns The server's system stats payload for display on this page.
 */
const fetchSystemStatsFn = createServerFn().handler(async () => {
  const apiUrl = process.env.COMFYUI_API_URL
  if (!apiUrl) {
    throw new Error('COMFYUI_API_URL is not set')
  }

  const response = await fetch(new URL('/system_stats', apiUrl))
  if (!response.ok) {
    throw new Error(`ComfyUI returned HTTP ${response.status}`)
  }

  return response.json()
})

/**
 * Inspect UNETLoader metadata and log the advertised model names.
 *
 * @returns The node definition with the model names exposed as a separate list.
 */
const fetchModelFoldersFn = createServerFn({ method: 'GET' }).handler(
  async () => {
    const apiUrl = process.env.COMFYUI_API_URL
    if (!apiUrl) {
      throw new Error('COMFYUI_API_URL is not set')
    }

    const response = await fetch(new URL('/object_info/UNETLoader', apiUrl))
    if (!response.ok) {
      throw new Error(`ComfyUI returned HTTP ${response.status}`)
    }
    const data = await response.json()
    const models = data?.UNETLoader?.input?.required?.unet_name[0]

    models.forEach((model: string) => {
      console.log('Model:', model)
    })

    return { ...data, models }
  },
)

/**
 * Read model, sampler, and scheduler choices for the diagnostic page.
 *
 * @returns The available choices, or empty lists for missing definitions.
 */
const getWorkflowOptionsFn = createServerFn({ method: 'GET' }).handler(
  async () => {
    const apiUrl = process.env.COMFYUI_API_URL
    if (!apiUrl) throw new Error('COMFYUI_API_URL is not set')

    const [unetRes, ksamplerRes] = await Promise.all([
      fetch(new URL('/object_info/UNETLoader', apiUrl)),
      fetch(new URL('/object_info/KSampler', apiUrl)),
    ])
    if (!unetRes.ok)
      throw new Error(`UNETLoader returned HTTP ${unetRes.status}`)
    if (!ksamplerRes.ok)
      throw new Error(`KSampler returned HTTP ${ksamplerRes.status}`)

    const [unetData, ksamplerData] = await Promise.all([
      unetRes.json(),
      ksamplerRes.json(),
    ])

    return {
      models: (unetData?.UNETLoader?.input?.required?.unet_name?.[0] ??
        []) as string[],
      samplers: (ksamplerData?.KSampler?.input?.required?.sampler_name?.[0] ??
        []) as string[],
      schedulers: (ksamplerData?.KSampler?.input?.required?.scheduler?.[0] ??
        []) as string[],
    }
  },
)

/**
 * Queue a raw API-format workflow on the configured ComfyUI server.
 * Unlike the builder's submit function, this does not patch an Anima template.
 *
 * @param request The server-function request. Its data is the complete workflow.
 * @returns ComfyUI's queue response, including the prompt ID.
 * @throws {Error} No target is configured or validation or submission fails.
 */
const submitPromptFn = createServerFn({ method: 'POST' })
  .validator((prompt: Record<string, unknown>) => {
    if (typeof prompt !== 'object' || Array.isArray(prompt)) {
      throw new Error('Expected a ComfyUI workflow in API format')
    }
    return prompt
  })
  .handler(async ({ data: prompt }) => {
    const apiUrl = process.env.COMFYUI_API_URL
    if (!apiUrl) {
      throw new Error('COMFYUI_API_URL is not set')
    }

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

    return response.json()
  })

export const Route = createFileRoute('/test-comfy')({
  component: RouteComponent,
  /** Load diagnostics in parallel before rendering the page. */
  loader: async () => {
    const [systemStats, modelFolders, workflowOptions] = await Promise.all([
      fetchSystemStatsFn(),
      fetchModelFoldersFn(),
      getWorkflowOptionsFn(),
    ])

    return { systemStats, modelFolders, workflowOptions }
  },
})

/**
 * Show connection diagnostics and an explicit action to queue the test workflow.
 */
function RouteComponent() {
  const { systemStats, workflowOptions } = Route.useLoaderData()

  return (
    <>
      <div>System Stats: {JSON.stringify(systemStats)}</div>
      <div>
        Workflow Options:
        <div>Models:</div>
        {workflowOptions.models.map((model) => (
          <div key={model}>{model}</div>
        ))}
        <div>Samplers:</div>
        {workflowOptions.samplers.map((sampler) => (
          <div key={sampler}>{sampler}</div>
        ))}
        <div>Schedulers:</div>
        {workflowOptions.schedulers.map((scheduler) => (
          <div key={scheduler}>{scheduler}</div>
        ))}
      </div>
      <br />
      <button
        type="button"
        className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        onClick={async () => {
          try {
            const { prompt_id } = await submitPromptFn({ data: workflow })
            console.log('Queued prompt:', prompt_id)
          } catch (error) {
            console.error('Could not queue workflow:', error)
          }
        }}
      >
        Queue workflow
      </button>
    </>
  )
}
