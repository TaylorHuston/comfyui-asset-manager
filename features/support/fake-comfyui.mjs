import { EventEmitter, once } from 'node:events'
import { createServer } from 'node:http'

const readOnlyResponses = {
  '/system_stats': {
    system: { os: 'posix', comfyui_version: 'fixture-version' },
    devices: [{ name: 'Fixture CPU', type: 'cpu' }],
  },
  '/object_info/UNETLoader': {
    UNETLoader: {
      input: { required: { unet_name: [['model-a.sft', 'model-b.sft']] } },
    },
  },
  '/object_info/KSampler': {
    KSampler: {
      input: {
        required: {
          sampler_name: [['euler', 'heun', 'dpmpp_2m']],
          scheduler: [['normal', 'karras']],
        },
      },
    },
  },
}

// Two synthetic pixels, served only for images in this scenario's history.
const fixturePng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAIAAAB7QOjdAAAAD0lEQVR4nGNweXd3d8d/AA35BFJWaekJAAAAAElFTkSuQmCC',
  'base64',
)

/** Keep synthetic prompt identifiers consistent across queue and history calls. */
export function fixturePromptId(jobNumber) {
  return `fixture-job-${jobNumber}`
}

/** Match the requested image to a reported result, including folder and type. */
function isReportedImage(history, query) {
  for (const entry of history.values()) {
    for (const output of Object.values(entry.outputs)) {
      if (
        output.images.some(
          ({ filename, subfolder, type }) =>
            query.get('filename') === filename &&
            query.get('subfolder') === subfolder &&
            query.get('type') === type,
        )
      )
        return true
    }
  }
  return false
}

/** Return the JSON workflow payload sent at the ComfyUI boundary. */
async function readSubmission(request) {
  const chunks = []
  for await (const chunk of request) chunks.push(chunk)
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

/** Serve synthetic choices and record queue attempts without forwarding them. */
export async function startFakeComfyUI() {
  let scenario
  const server = createServer(async (request, response) => {
    response.setHeader('Content-Type', 'application/json')
    const readOnlyResponse = readOnlyResponses[request.url]
    if (request.method === 'GET' && readOnlyResponse) {
      if (scenario?.failReadOnly) {
        response
          .writeHead(503)
          .end(JSON.stringify({ error: 'Fixture ComfyUI unavailable' }))
        return
      }
      response.end(JSON.stringify(readOnlyResponse))
      return
    }

    if (request.method === 'POST' && request.url === '/prompt' && scenario) {
      const { submissions, rejectSubmission } = scenario
      const submission = { payload: null }
      const submissionNumber = submissions.push(submission)
      try {
        submission.payload = await readSubmission(request)
      } catch {
        response.writeHead(400).end(JSON.stringify({ error: 'Expected JSON' }))
        return
      }

      if (submissionNumber === rejectSubmission) {
        response
          .writeHead(422)
          .end(JSON.stringify({ error: 'Fixture rejected the job' }))
        return
      }
      response.end(
        JSON.stringify({ prompt_id: fixturePromptId(submissionNumber) }),
      )
      return
    }

    if (request.method === 'GET' && scenario) {
      const url = new URL(request.url, 'http://127.0.0.1')
      if (url.pathname.startsWith('/history/fixture-job-')) {
        const promptId = url.pathname.slice('/history/'.length)
        const entry = scenario.history.get(promptId)
        // ComfyUI returns no history entry until the job has an outcome.
        response.end(JSON.stringify(entry ? { [promptId]: entry } : {}))
        scenario.historyChecks.add(promptId)
        scenario.historyEvents.emit(promptId)
        return
      }
      if (url.pathname === '/view') {
        if (isReportedImage(scenario.history, url.searchParams)) {
          response
            .writeHead(200, { 'Content-Type': 'image/png' })
            .end(fixturePng)
        } else {
          response
            .writeHead(404)
            .end(JSON.stringify({ error: 'Unknown fixture image' }))
        }
        return
      }
    }

    response.writeHead(501).end(JSON.stringify({ error: 'Not stubbed' }))
  })

  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  return {
    url: `http://127.0.0.1:${address.port}`,
    /** Replace all scenario-specific observations and response settings. */
    startScenario() {
      scenario = {
        submissions: [],
        rejectSubmission: undefined,
        failReadOnly: false,
        history: new Map(),
        historyChecks: new Set(),
        historyEvents: new EventEmitter(),
      }
      return scenario
    },
    close: () =>
      new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()))
      }),
  }
}
