import { getEnv } from "@/lib/env";
import { verifyLocalUploadToken, writeLocalObject } from "@/lib/storage/local-provider";
import { ALLOWED_MIME_TYPES } from "@/lib/storage/types";
import { jsonError, jsonOk } from "@/lib/api";

export const runtime = "nodejs";

/** Signed local-dev upload endpoint mirroring S3 presigned PUT behaviour. */
export async function PUT(request: Request) {
  const url = new URL(request.url);
  const key = url.searchParams.get("key") || "";
  const contentType = url.searchParams.get("contentType") || "";
  const maxBytes = Number(url.searchParams.get("maxBytes") || 0);
  const expiresAt = Number(url.searchParams.get("expiresAt") || 0);
  const token = url.searchParams.get("token") || "";

  if (!key.startsWith("uploads/") || key.includes("..")) return jsonError("Invalid storage key", 400);
  if (!ALLOWED_MIME_TYPES[contentType]) return jsonError("Unsupported media type", 415);
  if (!verifyLocalUploadToken(key, contentType, maxBytes, expiresAt, token)) {
    return jsonError("Upload link expired or invalid", 403);
  }

  const buffer = Buffer.from(await request.arrayBuffer());
  if (buffer.byteLength === 0 || buffer.byteLength > maxBytes || buffer.byteLength > getEnv().MAX_UPLOAD_BYTES) {
    return jsonError("File exceeds allowed size", 413);
  }
  await writeLocalObject(key, buffer);
  return jsonOk({ ok: true, sizeBytes: buffer.byteLength });
}
