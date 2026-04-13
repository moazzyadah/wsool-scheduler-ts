import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getEnv } from "../config/env";

export class S3UploadError extends Error {
  constructor(message: string, public readonly cause?: unknown) {
    super(message);
    this.name = "S3UploadError";
  }
}

export function sanitizeFilename(name: string, timestampMs: number): string {
  const lastDot = name.lastIndexOf(".");
  let stem = lastDot > 0 ? name.slice(0, lastDot) : name;
  let ext = lastDot > 0 ? name.slice(lastDot) : ".bin";
  // Keep alphanumerics, collapse others to underscore
  stem = stem.replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  ext = ext.replace(/[^a-zA-Z0-9.]+/g, "");
  if (!stem) stem = "file";
  const tsSuffix = `_${timestampMs}`;
  const maxStem = 200 - tsSuffix.length - ext.length;
  if (stem.length > maxStem) stem = stem.slice(0, maxStem);
  return `${stem}${tsSuffix}${ext}`;
}

let client: S3Client | null = null;

function s3(): S3Client {
  if (client) return client;
  const env = getEnv();
  client = new S3Client({
    region: env.S3_REGION,
    endpoint: env.S3_ENDPOINT,
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    },
    forcePathStyle: true,
  });
  return client;
}

export async function uploadMedia(input: {
  buffer: Buffer;
  filename: string;
  mimeType: string;
}): Promise<{ url: string; key: string }> {
  const env = getEnv();
  const key = sanitizeFilename(input.filename, Date.now());
  try {
    await s3().send(
      new PutObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: key,
        Body: input.buffer,
        ContentType: input.mimeType,
      })
    );
  } catch (err) {
    throw new S3UploadError(`Failed to upload ${key}`, err);
  }
  const base = env.S3_PUBLIC_BASE_URL.replace(/\/+$/, "");
  return { url: `${base}/${key}`, key };
}
