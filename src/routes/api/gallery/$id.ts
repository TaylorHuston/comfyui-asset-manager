import { createFileRoute } from '@tanstack/react-router'
import { readVerifiedAssetFile } from '@/server/gallery-db'

export const Route = createFileRoute('/api/gallery/$id')({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const result = readVerifiedAssetFile(
          params.id,
          request.headers.get('if-none-match'),
        )
        if (result.status === 'not-found') {
          return new Response('Not found', { status: 404 })
        }

        if (result.status === 'not-modified') {
          return new Response(null, {
            status: 304,
            headers: {
              ETag: result.etag,
              'Cache-Control': 'private, max-age=60',
            },
          })
        }

        const body = new Uint8Array(result.bytes)
        return new Response(body, {
          status: 200,
          headers: {
            'Content-Type': 'image/png',
            'Content-Length': String(body.byteLength),
            ETag: result.etag,
            'Cache-Control': 'private, max-age=60',
            'X-Content-Type-Options': 'nosniff',
          },
        })
      },
    },
  },
})
