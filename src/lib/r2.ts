import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { getEnv } from "./env";

const globalForR2 = globalThis as unknown as {
  r2Client?: S3Client;
};

export function isR2Configured(): boolean {
  const env = getEnv();
  return Boolean(
    env.R2_ACCOUNT_ID &&
      env.R2_ACCESS_KEY_ID &&
      env.R2_SECRET_ACCESS_KEY &&
      env.R2_BUCKET_NAME
  );
}

export function getR2Client(): S3Client {
  const env = getEnv();
  if (!isR2Configured()) {
    throw new Error(
      "Cloudflare R2 is not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET_NAME in .env."
    );
  }

  if (!globalForR2.r2Client) {
    globalForR2.r2Client = new S3Client({
      region: "auto",
      endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: env.R2_ACCESS_KEY_ID,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY,
      },
    });
  }
  return globalForR2.r2Client;
}

export async function uploadToR2(
  key: string,
  body: Buffer,
  contentType = "image/webp"
): Promise<string> {
  const env = getEnv();
  const client = getR2Client();

  await client.send(
    new PutObjectCommand({
      Bucket: env.R2_BUCKET_NAME,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    })
  );

  if (env.R2_PUBLIC_URL) {
    const base = env.R2_PUBLIC_URL.replace(/\/+$/, "");
    return `${base}/${key}`;
  }

  return `/api/r2/${key}`;
}

export async function getFromR2(key: string): Promise<{
  body: Uint8Array;
  contentType: string;
  etag?: string;
} | null> {
  const env = getEnv();
  const client = getR2Client();

  try {
    const res = await client.send(
      new GetObjectCommand({
        Bucket: env.R2_BUCKET_NAME,
        Key: key,
      })
    );

    if (!res.Body) return null;
    const bytes = await res.Body.transformToByteArray();
    return {
      body: bytes,
      contentType: res.ContentType || "image/webp",
      etag: res.ETag,
    };
  } catch {
    return null;
  }
}
