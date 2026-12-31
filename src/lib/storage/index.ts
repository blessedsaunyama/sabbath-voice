import { getEnv, getStorageConfig } from "@/lib/env";
import { LocalStorageProvider } from "./local-provider";
import { S3StorageProvider } from "./s3-provider";
import type { StorageProvider } from "./types";

let cached: StorageProvider | null = null;

export function getStorageProvider(): StorageProvider {
  if (cached) return cached;
  const config = getStorageConfig();
  if (config.provider === "r2") {
    cached = new S3StorageProvider({
      name: "r2",
      bucket: config.bucket,
      endpoint: config.endpoint,
      region: config.region,
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
      publicBaseUrl: config.publicBaseUrl,
    });
  } else if (config.provider === "neon") {
    cached = new S3StorageProvider({
      name: "neon",
      bucket: config.bucket,
      endpoint: config.endpoint,
      region: config.region,
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    });
  } else {
    cached = new LocalStorageProvider();
  }
  return cached;
}

export { ALLOWED_MIME_TYPES, maxBytesForKind } from "./types";
export type { StorageProvider, PresignedUpload, ObjectInfo } from "./types";
export { getEnv };
