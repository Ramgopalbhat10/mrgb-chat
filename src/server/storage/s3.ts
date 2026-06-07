import { S3Client } from '@aws-sdk/client-s3'

type S3Config = {
  client: S3Client
  bucket: string
}

let cached: S3Config | null = null

function required(name: string): string {
  const value = process.env[name]
  if (!value) {
    throw new Error(`Missing environment variable: ${name}`)
  }
  return value
}

function createConfig(): S3Config {
  const bucket = required('TIGRIS_S3_BUCKET')
  const endpoint = required('TIGRIS_S3_ENDPOINT')
  const region = required('TIGRIS_S3_REGION')
  const accessKeyId = required('TIGRIS_S3_ACCESS_KEY_ID')
  const secretAccessKey = required('TIGRIS_S3_SECRET_ACCESS_KEY')

  const client = new S3Client({
    region,
    endpoint,
    forcePathStyle: true,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  })

  return { client, bucket }
}

function getConfig(): S3Config {
  if (!cached) {
    cached = createConfig()
  }
  return cached
}

export function getS3Client(): S3Client {
  return getConfig().client
}

export function getBucket(): string {
  return getConfig().bucket
}
