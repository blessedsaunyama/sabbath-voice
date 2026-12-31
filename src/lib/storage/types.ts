export type StorageProviderName = "r2" | "neon" | "local";

export type MediaKind = "audio" | "video" | "image";

export interface PresignedUpload {
  provider: StorageProviderName;
  bucket: string;
  storageKey: string;
  uploadUrl: string;
  headers: Record<string, string>;
  expiresInSeconds: number;
}

export interface ObjectInfo {
  exists: boolean;
  sizeBytes: number;
  contentType?: string;
}

export type ObjectRange = { start: number; end?: number };

export type ObjectStreamResult = {
  status: number;
  stream: ReadableStream<Uint8Array>;
  contentType: string;
  contentLength: number;
  contentRange?: string;
  acceptRanges: string;
};

export interface StorageProvider {
  readonly name: StorageProviderName;
  readonly bucket: string;
  createPresignedUpload(key: string, contentType: string, maxBytes: number): Promise<PresignedUpload>;
  verifyObject(key: string): Promise<ObjectInfo>;
  getReadUrl(key: string, options?: { download?: string }): Promise<string | null>;
  getObjectStream(key: string, range?: ObjectRange): Promise<ObjectStreamResult | null>;
  deleteObject(key: string): Promise<void>;
}

export const ALLOWED_MIME_TYPES: Record<string, MediaKind> = {
  "audio/mpeg": "audio",
  "audio/mp3": "audio",
  "audio/mp4": "audio",
  "audio/x-m4a": "audio",
  "audio/m4a": "audio",
  "audio/wav": "audio",
  "audio/ogg": "audio",
  "video/mp4": "video",
  "image/jpeg": "image",
  "image/png": "image",
  "image/webp": "image",
};

export const EXTENSION_MIME_MAP: Record<string, string> = {
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".mp4": "video/mp4",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

export function maxBytesForKind(kind: MediaKind, configuredMax: number): number {
  if (kind === "audio") return Math.min(configuredMax, 262_144_000); // 250 MB
  if (kind === "image") return Math.min(configuredMax, 10_485_760); // 10 MB
  return Math.min(configuredMax, 1_073_741_824); // 1 GB video
}
