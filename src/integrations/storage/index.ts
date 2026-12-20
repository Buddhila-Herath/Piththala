import "server-only";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "@/lib/env";

/**
 * Object storage adapter for Cloudflare R2 (S3-compatible). Files live in R2; metadata lives in the
 * Media table (spec p.1). Private evidence is only ever served through short-lived signed links
 * issued after a fresh permission check (spec p.11 "Media").
 */
/** Signed upload and download links are bearer credentials, so they stay short-lived (03 DB06). */
const UPLOAD_URL_TTL_S = 300;
const DOWNLOAD_URL_TTL_S = 60;

export interface ObjectStorage {
  presignUpload(key: string, mime: string, bytes: number): Promise<string>;
  presignDownload(key: string, expiresSeconds?: number): Promise<string>;
  publicUrl(key: string): string | null;
}

class R2Storage implements ObjectStorage {
  private client: S3Client;
  constructor(
    accountId: string,
    accessKeyId: string,
    secretAccessKey: string,
    private bucket: string,
    private publicBase?: string,
  ) {
    this.client = new S3Client({
      region: "auto",
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId, secretAccessKey },
    });
  }

  presignUpload(key: string, mime: string, bytes: number) {
    return getSignedUrl(
      this.client,
      new PutObjectCommand({ Bucket: this.bucket, Key: key, ContentType: mime, ContentLength: bytes }),
      { expiresIn: UPLOAD_URL_TTL_S },
    );
  }

  presignDownload(key: string, expiresSeconds = DOWNLOAD_URL_TTL_S) {
    return getSignedUrl(this.client, new GetObjectCommand({ Bucket: this.bucket, Key: key }), {
      expiresIn: expiresSeconds,
    });
  }

  publicUrl(key: string) {
    return this.publicBase ? `${this.publicBase.replace(/\/$/, "")}/${key}` : null;
  }
}

let storage: ObjectStorage | undefined;

export function getStorage(): ObjectStorage {
  if (storage) return storage;
  const e = env();
  if (!e.R2_ACCOUNT_ID || !e.R2_ACCESS_KEY_ID || !e.R2_SECRET_ACCESS_KEY || !e.R2_BUCKET) {
    throw new Error("Cloudflare R2 is not configured. Set the R2_* variables (see README).");
  }
  storage = new R2Storage(e.R2_ACCOUNT_ID, e.R2_ACCESS_KEY_ID, e.R2_SECRET_ACCESS_KEY, e.R2_BUCKET, e.R2_PUBLIC_URL);
  return storage;
}

export function isStorageConfigured(): boolean {
  const e = env();
  return Boolean(e.R2_ACCOUNT_ID && e.R2_ACCESS_KEY_ID && e.R2_SECRET_ACCESS_KEY && e.R2_BUCKET);
}
