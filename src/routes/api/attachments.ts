import { GetObjectCommand } from '@aws-sdk/client-s3'
import { createFileRoute } from '@tanstack/react-router'
import { getBucket, getS3Client } from '@/server/storage/s3'
import { requireAuth } from '@/server/auth/get-session'

type S3ResponseBody = {
  transformToWebStream?: () => ReadableStream<Uint8Array>
  transformToByteArray?: () => Promise<Uint8Array>
}

function getUserAttachmentPrefix(userId: string): string {
  return `chat-attachments/${encodeURIComponent(userId)}/`
}

async function toResponseBody(body: S3ResponseBody): Promise<BodyInit> {
  if (body.transformToWebStream) {
    return body.transformToWebStream()
  }
  if (body.transformToByteArray) {
    return await body.transformToByteArray()
  }
  throw new Error('Unsupported S3 response body')
}

export const Route = createFileRoute('/api/attachments')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const auth = await requireAuth(request)
        if (!auth.authorized) return auth.response

        const url = new URL(request.url)
        const key = url.searchParams.get('key')
        const prefix = getUserAttachmentPrefix(auth.user.id)
        if (!key || !key.startsWith(prefix)) {
          return new Response('Not found', { status: 404 })
        }

        try {
          const result = await getS3Client().send(
            new GetObjectCommand({
              Bucket: getBucket(),
              Key: key,
            }),
          )

          if (!result.Body) {
            return new Response('Not found', { status: 404 })
          }

          return new Response(await toResponseBody(result.Body), {
            headers: {
              'Content-Type': result.ContentType ?? 'application/octet-stream',
              'Cache-Control': 'private, max-age=3600',
            },
          })
        } catch (error) {
          console.error('Failed to fetch attachment:', error)
          return new Response('Not found', { status: 404 })
        }
      },
    },
  },
})
