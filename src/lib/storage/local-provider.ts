import { createHmac, timingSafeEqual } from "crypto";
import { createReadStream } from "fs";
import { mkdir, stat, unlink, writeFile } from "fs/promises";
import path from "path";
import { Readable } from "stream";
import { getAppUrl, getEnv } from "@/lib/env";
import type { ObjectInfo, ObjectRange, ObjectStreamResult, PresignedUpload, StorageProvider } from "./types";

const STORAGE_ROOT = path.join(process.cwd(), "storage");

function guessContentType(key: string): string {
  const ext = path.extname(key).toLowerCase();
  const map: Record<string, string> = {
    ".mp3": "audio/mpeg",
    ".m4a": "audio/mp4",
    ".wav": "audio/wav",
    ".ogg": "audio/ogg",
    ".mp4": "video/mp4",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
  };
  return map[ext] || "application/octet-stream";
}

function sign(key: string, contentType: string, maxBytes: number, expiresAt: number): string {
  const secret = getEnv().BETTER_AUTH_SECRET || "local-dev-storage-secret";
  return createHmac("sha256", secret)
    .update(`${key}|${contentType}|${maxBytes}|${expiresAt}`)
    .digest("hex");
}

export function verifyLocalUploadToken(
  key: string,
  contentType: string,
  maxBytes: number,
  expiresAt: number,
  token: string,
): boolean {
  if (Number(expiresAt) < Date.now()) return false;
  const expected = sign(key, contentType, maxBytes, Number(expiresAt));
  const a = Buffer.from(expected);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function safeStoragePath(key: string): string {
  const normalized = path.normalize(key).replace(/^(\.\.[/\\])+/, "");
  const full = path.resolve(STORAGE_ROOT, normalized);
  if (!full.startsWith(path.resolve(STORAGE_ROOT) + path.sep)) {
    throw new Error("Invalid storage key");
  }
  return full;
}

export class LocalStorageProvider implements StorageProvider {
  readonly name = "local" as const;
  readonly bucket = "local";

  async createPresignedUpload(key: string, contentType: string, maxBytes: number): Promise<PresignedUpload> {
    const expiresAt = Date.now() + 15 * 60 * 1000;
    const token = sign(key, contentType, maxBytes, expiresAt);
    const params = new URLSearchParams({
      key,
      contentType,
      maxBytes: String(maxBytes),
      expiresAt: String(expiresAt),
      token,
    });
    return {
      provider: "local",
      bucket: this.bucket,
      storageKey: key,
      uploadUrl: `${getAppUrl()}/api/storage/local?${params.toString()}`,
      headers: { "Content-Type": contentType },
      expiresInSeconds: 900,
    };
  }

  async verifyObject(key: string): Promise<ObjectInfo> {
    try {
      const s = await stat(safeStoragePath(key));
      return { exists: s.isFile(), sizeBytes: s.size };
    } catch {
      return { exists: false, sizeBytes: 0 };
    }
  }

  async getReadUrl(key: string): Promise<string | null> {
    const info = await this.verifyObject(key);
    if (!info.exists) return null;
    return `${getAppUrl()}/api/media/local/${encodeURIComponent(key)}`;
  }

  async getObjectStream(key: string, range?: ObjectRange): Promise<ObjectStreamResult | null> {
    const full = safeStoragePath(key);
    let info;
    try {
      info = await stat(full);
    } catch {
      return null;
    }
    if (!info.isFile()) return null;
    const size = info.size;
    const start = range?.start ?? 0;
    const end = range?.end !== undefined ? Math.min(range.end, size - 1) : size - 1;
    if (start >= size || start > end) return { status: 416, stream: Readable.toWeb(Readable.from([])) as ReadableStream<Uint8Array>, contentType: "application/octet-stream", contentLength: 0, contentRange: `bytes */${size}`, acceptRanges: "bytes" };
    const readStream = createReadStream(full, { start, end });
    return {
      status: range ? 206 : 200,
      stream: Readable.toWeb(readStream) as ReadableStream<Uint8Array>,
      contentType: guessContentType(key),
      contentLength: end - start + 1,
      contentRange: range ? `bytes ${start}-${end}/${size}` : undefined,
      acceptRanges: "bytes",
    };
  }

  async deleteObject(key: string): Promise<void> {
    try {
      await unlink(safeStoragePath(key));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }

  async writeObject(key: string, data: Buffer): Promise<void> {
    const target = safeStoragePath(key);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, data);
  }
}

export async function writeLocalObject(key: string, data: Buffer): Promise<void> {
  await new LocalStorageProvider().writeObject(key, data);
}
