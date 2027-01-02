import fs from 'node:fs'
import { createFileRoute } from '@tanstack/react-router'
import { resolveAssetFile } from '@/server/gallery-db'

export const Route = createFileRoute('/api/gallery/$id')({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const resolved = resolveAssetFile(params.id)
        if (!resolved) {
          return new Response('Not found', { status: 404 })
        }

        const etag = `"${resolved.stat.size}-${Math.trunc(resolved.stat.mtimeMs)}"`
        if (request.headers.get('if-none-match') === etag) {
          return new Response(null, {
            status: 304,
            headers: {
              ETag: etag,
              'Cache-Control': 'private, max-age=60',
            },
          })
        }

        const bytes = fs.readFileSync(resolved.filePath)
        return new Response(bytes, {
          status: 200,
          headers: {
            'Content-Type': 'image/png',
            'Content-Length': String(bytes.byteLength),
            ETag: etag,
            'Cache-Control': 'private, max-age=60',
            'X-Content-Type-Options': 'nosniff',
          },
        })
      },
    },
  },
})
