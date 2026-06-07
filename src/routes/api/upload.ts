import { PutObjectCommand } from '@aws-sdk/client-s3'
import { createFileRoute } from '@tanstack/react-router'
import { getBucket, getS3Client } from '@/server/storage/s3'
import { requireAuth } from '@/server/auth/get-session'

const MAX_FILE_SIZE = 10 * 1024 * 1024

const MIME_EXTENSIONS = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'application/pdf': 'pdf',
} as const

type AllowedMimeType = keyof typeof MIME_EXTENSIONS

function isAllowedMimeType(value: string): value is AllowedMimeType {
  return value in MIME_EXTENSIONS
}

function getUserAttachmentPrefix(userId: string): string {
  return `chat-attachments/${encodeURIComponent(userId)}/`
}

export const Route = createFileRoute('/api/upload')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = await requireAuth(request)
        if (!auth.authorized) return auth.response

        const formData = await request.formData()
        const file = formData.get('file')
        if (!(file instanceof File)) {
          return new Response('Missing file', { status: 400 })
        }

        if (!isAllowedMimeType(file.type)) {
          return new Response('Unsupported file type', { status: 400 })
        }

        if (file.size > MAX_FILE_SIZE) {
          return new Response('File exceeds 10MB limit', { status: 400 })
        }

        const key = `${getUserAttachmentPrefix(auth.user.id)}${crypto.randomUUID()}.${
          MIME_EXTENSIONS[file.type]
        }`
        const body = new Uint8Array(await file.arrayBuffer())

        await getS3Client().send(
          new PutObjectCommand({
            Bucket: getBucket(),
            Key: key,
            Body: body,
            ContentType: file.type,
          }),
        )

        return Response.json({
          key,
          mimeType: file.type,
          name: file.name,
        })
      },
    },
  },
})
