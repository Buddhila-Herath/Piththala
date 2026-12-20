import { MEDIA_MIMES, MEDIA_PURPOSES } from "@/lib/domain/values";

/**
 * Upload pre-checks — 03-security-mechanism.md DB07, P19–P22, T07; spec p.11 "Media".
 *
 * - Archives are rejected by default (no feature requires them): ZIP, gzip, 7z, RAR, tar.
 * - The declared MIME must be allowlisted for the purpose AND match the file's magic bytes.
 * - Storage keys are generated server-side; client file names are never used as paths (P07).
 * Uploaded files stay PENDING/PRIVATE (quarantine) until a worker re-encodes images with Sharp,
 * strips metadata and approves them (milestone 3).
 */
export type MediaMime = (typeof MEDIA_MIMES)[number];
export type MediaPurpose = (typeof MEDIA_PURPOSES)[number];

export const MAX_BYTES: Record<MediaPurpose, number> = {
  EVIDENCE: 10 * 1024 * 1024,
  PRODUCT: 8 * 1024 * 1024,
  REVIEW: 5 * 1024 * 1024,
  CATEGORY: 4 * 1024 * 1024,
  ARTICLE: 8 * 1024 * 1024,
};

const ALLOWED: Record<MediaPurpose, readonly MediaMime[]> = {
  EVIDENCE: ["image/jpeg", "image/png", "image/webp", "application/pdf"],
  PRODUCT: ["image/jpeg", "image/png", "image/webp"],
  REVIEW: ["image/jpeg", "image/png", "image/webp"],
  CATEGORY: ["image/jpeg", "image/png", "image/webp"],
  ARTICLE: ["image/jpeg", "image/png", "image/webp"],
};

/** Image dimension ceiling, enforced when decoding (decompression-bomb guard for images, P19). */
export const MAX_IMAGE_PIXELS = 40_000_000;

function startsWith(bytes: Uint8Array, sig: number[], offset = 0): boolean {
  if (bytes.length < offset + sig.length) return false;
  return sig.every((b, i) => bytes[offset + i] === b);
}

/** Detect type from the first bytes. Returns null when unknown. */
export function sniff(head: Uint8Array): MediaMime | "archive" | null {
  if (startsWith(head, [0x50, 0x4b, 0x03, 0x04]) || startsWith(head, [0x50, 0x4b, 0x05, 0x06])) return "archive"; // zip
  if (startsWith(head, [0x1f, 0x8b])) return "archive"; // gzip
  if (startsWith(head, [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c])) return "archive"; // 7z
  if (startsWith(head, [0x52, 0x61, 0x72, 0x21])) return "archive"; // rar
  if (startsWith(head, [0x75, 0x73, 0x74, 0x61, 0x72], 257)) return "archive"; // tar
  if (startsWith(head, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(head, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (startsWith(head, [0x52, 0x49, 0x46, 0x46]) && startsWith(head, [0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  if (startsWith(head, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf";
  return null;
}

export type UploadCheck =
  | { ok: true; mime: MediaMime }
  | { ok: false; reason: "too_large" | "empty" | "type_not_allowed" | "content_mismatch" | "archive_rejected" };

/** Declared-metadata check, used before issuing a presigned upload URL. */
export function checkDeclared(purpose: MediaPurpose, mime: string, bytes: number): UploadCheck {
  if (!Number.isInteger(bytes) || bytes <= 0) return { ok: false, reason: "empty" };
  if (bytes > MAX_BYTES[purpose]) return { ok: false, reason: "too_large" };
  if (!(ALLOWED[purpose] as readonly string[]).includes(mime)) return { ok: false, reason: "type_not_allowed" };
  return { ok: true, mime: mime as MediaMime };
}

/** Content check on the stored object's head bytes, used before leaving quarantine. */
export function checkContent(
  purpose: MediaPurpose,
  declaredMime: string,
  head: Uint8Array,
  bytes: number,
): UploadCheck {
  const declared = checkDeclared(purpose, declaredMime, bytes);
  if (!declared.ok) return declared;
  const detected = sniff(head);
  if (detected === "archive") return { ok: false, reason: "archive_rejected" };
  if (detected !== declared.mime) return { ok: false, reason: "content_mismatch" };
  return declared;
}

/** Server-generated object key; never derived from the client file name (P07). */
export function objectKey(purpose: MediaPurpose, ownerId: string, mime: MediaMime): string {
  const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" }[mime];
  const visibility = purpose === "EVIDENCE" ? "private" : "quarantine";
  return `${visibility}/${purpose.toLowerCase()}/${ownerId}/${crypto.randomUUID()}.${ext}`;
}
