import { GetObjectCommand } from '@aws-sdk/client-s3'
import type { UIMessage } from 'ai'
import { getBucket, getS3Client } from './s3'

const PROXY_PATH = '/api/attachments'

function extractS3Key(url: string): string | null {
  try {
    const parsed = new URL(url, 'http://localhost')
    if (parsed.pathname !== PROXY_PATH) return null
    return parsed.searchParams.get('key')
  } catch {
    return null
  }
}

async function fetchAsDataUrl(
  key: string,
  mediaType: string,
): Promise<string | null> {
  try {
    const result = await getS3Client().send(
      new GetObjectCommand({ Bucket: getBucket(), Key: key }),
    )
    if (!result.Body?.transformToByteArray) return null
    const bytes = await result.Body.transformToByteArray()
    const base64 = Buffer.from(bytes).toString('base64')
    return `data:${mediaType};base64,${base64}`
  } catch (error) {
    console.error('Failed to resolve attachment from S3:', key, error)
    return null
  }
}

/**
 * Walk through UIMessages and replace any `file` part whose `url` points at
 * the local `/api/attachments` proxy with a `data:` URL carrying the actual
 * bytes fetched from S3.  This is necessary because `convertToModelMessages`
 * forwards `url` verbatim as `data` to the model provider, and providers
 * such as Gemini expect base64-encoded bytes — not a relative path.
 */
export async function resolveAttachmentUrls(
  messages: Array<UIMessage>,
): Promise<Array<UIMessage>> {
  const resolved = await Promise.all(
    messages.map(async (message) => {
      const hasProxyParts = message.parts.some(
        (part) =>
          part.type === 'file' &&
          typeof (part as { url?: string }).url === 'string' &&
          extractS3Key((part as { url: string }).url) !== null,
      )
      if (!hasProxyParts) return message

      const parts = await Promise.all(
        message.parts.map(async (part) => {
          if (part.type !== 'file') return part
          const filePart = part as { url?: string; mediaType: string }
          if (typeof filePart.url !== 'string') return part
          const key = extractS3Key(filePart.url)
          if (!key) return part
          const dataUrl = await fetchAsDataUrl(key, filePart.mediaType)
          if (!dataUrl) return part
          return { ...part, url: dataUrl }
        }),
      )
      return { ...message, parts }
    }),
  )
  return resolved
}
