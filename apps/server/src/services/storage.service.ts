import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { ERROR_CODES } from "@workly/shared";

import { env } from "../config/env.js";
import { AppError } from "../utils/app-error.js";

/** Private file storage behind the S3 API. Nothing else in the application knows which provider it is. */

const LINK_SECONDS = 60;

function unavailable(cause?: unknown): AppError {
  return new AppError(503, ERROR_CODES.STORAGE_UNAVAILABLE, "File storage is not available. Try again later.", { cause });
}

let connection: { client: S3Client; Bucket: string } | undefined;

function getStorage() {
  const { STORAGE_BUCKET, AWS_ENDPOINT_URL_S3, AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY } = env;
  if (!STORAGE_BUCKET || !AWS_REGION || !AWS_ACCESS_KEY_ID || !AWS_SECRET_ACCESS_KEY) {
    throw unavailable(new Error("Storage is not configured. See apps/server/.env.example."));
  }
  connection ??= {
    Bucket: STORAGE_BUCKET,
    client: new S3Client({
      region: AWS_REGION,
      credentials: { accessKeyId: AWS_ACCESS_KEY_ID, secretAccessKey: AWS_SECRET_ACCESS_KEY },
      ...(AWS_ENDPOINT_URL_S3 ? { endpoint: AWS_ENDPOINT_URL_S3 } : {}),
      // Neon has the bucket in the path. AWS and most others accept that as well.
      forcePathStyle: true,
      requestHandler: { connectionTimeout: 5_000, requestTimeout: 30_000 },
    }),
  };
  return connection;
}

export async function storeFile(key: string, data: Uint8Array, mimeType: string): Promise<void> {
  const { client, Bucket } = getStorage();
  try {
    await client.send(new PutObjectCommand({ Bucket, Key: key, Body: data, ContentType: mimeType }));
  } catch (error) {
    throw unavailable(error);
  }
}

export async function removeFile(key: string): Promise<void> {
  const { client, Bucket } = getStorage();
  await client.send(new DeleteObjectCommand({ Bucket, Key: key }));
}

/** RFC 6266: a plain name for old programs, and the real one, which may contain any letter. */
export function contentDisposition(fileName: string): string {
  const plain = fileName.replace(/[^\x20-\x7e]|["\\%]/g, "_");
  const encoded = encodeURIComponent(fileName).replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
  return `attachment; filename="${plain}"; filename*=UTF-8''${encoded}`;
}

/** Anyone with this address can download the file until it expires, so it is created per download, after checking access. */
export function createDownloadLink(key: string, fileName: string, mimeType: string): Promise<string> {
  const { client, Bucket } = getStorage();
  const command = new GetObjectCommand({
    Bucket,
    Key: key,
    // Always saved, never opened in the browser as a page.
    ResponseContentDisposition: contentDisposition(fileName),
    ResponseContentType: mimeType,
  });
  return getSignedUrl(client, command, { expiresIn: LINK_SECONDS });
}
