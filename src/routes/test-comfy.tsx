import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { PlayIcon } from 'lucide-react'

import { AppShell } from '@/components/AppShell'
import { PageFrame } from '@/components/page-frame'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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
  const [queueMessage, setQueueMessage] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  return (
    <AppShell>
      <PageFrame
        width="wide"
        title="ComfyUI diagnostics"
        description="Inspect server stats and advertised Anima node options without queueing work."
        actions={
          <Button
            type="button"
            size="comfortable"
            disabled={submitting}
            onClick={async () => {
              setSubmitting(true)
              setQueueMessage(null)
              try {
                const { prompt_id } = await submitPromptFn({ data: workflow })
                console.log('Queued prompt:', prompt_id)
                setQueueMessage(`Queued sample workflow (${prompt_id}).`)
              } catch (error) {
                console.error('Could not queue workflow:', error)
                setQueueMessage(
                  `Error: ${error instanceof Error ? error.message : String(error)}`,
                )
              } finally {
                setSubmitting(false)
              }
            }}
          >
            <PlayIcon data-icon="inline-start" aria-hidden="true" />
            Queue workflow
          </Button>
        }
      >
        {queueMessage && (
          <Alert
            variant={queueMessage.startsWith('Error:') ? 'destructive' : 'default'}
          >
            <AlertDescription>{queueMessage}</AlertDescription>
          </Alert>
        )}

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle>System stats</CardTitle>
            <Badge variant="secondary">Read-only check</Badge>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-lg bg-background p-3 font-mono text-xs text-foreground ring-1 ring-border">
              System Stats: {JSON.stringify(systemStats)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Workflow options</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-1 text-sm [overflow-wrap:anywhere]">
              <div className="pt-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Models:
              </div>
              {workflowOptions.models.map((model) => (
                <div key={model} className="font-mono text-xs text-foreground">
                  {model}
                </div>
              ))}
              <div className="pt-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Samplers:
              </div>
              {workflowOptions.samplers.map((sampler) => (
                <div
                  key={sampler}
                  className="font-mono text-xs text-foreground"
                >
                  {sampler}
                </div>
              ))}
              <div className="pt-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Schedulers:
              </div>
              {workflowOptions.schedulers.map((scheduler) => (
                <div
                  key={scheduler}
                  className="font-mono text-xs text-foreground"
                >
                  {scheduler}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </PageFrame>
    </AppShell>
  )
}
