import { randomUUID } from "crypto";
import path from "path";
import { db } from "@/lib/db";
import { mediaAssets } from "@/db/schema";
import { getEnv } from "@/lib/env";
import { getStorageProvider, ALLOWED_MIME_TYPES, maxBytesForKind } from "@/lib/storage";
import { uploadRequestSchema } from "@/lib/validators";
import { canUploadMedia } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { clientIp, jsonError, jsonOk, parseJson, requireRateLimit } from "@/lib/api";

export const runtime = "nodejs";

const EXT_BY_MIME: Record<string, string> = {
  "audio/mpeg": ".mp3",
  "audio/mp3": ".mp3",
  "audio/mp4": ".m4a",
  "audio/x-m4a": ".m4a",
  "audio/m4a": ".m4a",
  "audio/wav": ".wav",
  "audio/ogg": ".ogg",
  "video/mp4": ".mp4",
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to upload media", 401);
  if (!canUploadMedia(user)) return jsonError("You do not have permission to upload media", 403);
  const limited = requireRateLimit(request, "upload-presign", 30, 10 * 60_000);
  if (limited) return limited;

  const body = await parseJson(request);
  const parsed = uploadRequestSchema.safeParse(body);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Invalid upload request", 400);

  const { fileName, contentType, sizeBytes, kind } = parsed.data;
  const detectedKind = ALLOWED_MIME_TYPES[contentType];
  if (!detectedKind) return jsonError("Unsupported file type", 415);
  if (kind && kind !== detectedKind) return jsonError("File type does not match selected media kind", 400);
  const ext = path.extname(fileName).toLowerCase() || EXT_BY_MIME[contentType] || "";
  const expectedExt = EXT_BY_MIME[contentType];
  if (expectedExt && ext && ext !== expectedExt && !(contentType.startsWith("audio/") && [".mp3", ".m4a"].includes(ext))) {
    return jsonError("File extension does not match its content type", 400);
  }
  const maxBytes = maxBytesForKind(detectedKind, getEnv().MAX_UPLOAD_BYTES);
  if (sizeBytes > maxBytes) return jsonError(`File is too large (max ${Math.round(maxBytes / 1024 / 1024)} MB)`, 413);

  const safeName = path.basename(fileName).replace(/[^a-zA-Z0-9._ -]/g, "_").slice(0, 180);
  const assetId = randomUUID();
  const now = new Date();
  const folder = `${detectedKind}/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const safeStem =
    path.basename(safeName, path.extname(safeName)).replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) ||
    "media";
  const key = `${folder}/${assetId}-${safeStem}${ext}`;
  const provider = getStorageProvider();

  const [asset] = await db
    .insert(mediaAssets)
    .values({
      id: assetId,
      storageProvider: provider.name,
      storageKey: key,
      bucket: provider.bucket,
      fileName: safeName,
      mimeType: contentType,
      sizeBytes,
      kind: detectedKind,
      status: "pending",
      uploadedBy: user.id,
    })
    .returning();

  const presigned = await provider.createPresignedUpload(key, contentType, maxBytes);
  await audit(user, "upload.presign", "media_asset", asset.id, { fileName: safeName, contentType, sizeBytes, provider: provider.name }, clientIp(request));

  return jsonOk({
    assetId: asset.id,
    ...presigned,
  });
}
