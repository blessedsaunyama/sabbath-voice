import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { mediaAssets } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { canManageAnyChurch } from "@/lib/permissions";
import { getStorageProvider } from "@/lib/storage";
import { audit } from "@/lib/audit";
import { clientIp, isUuid, jsonError, jsonOk, parseJson } from "@/lib/api";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to verify uploads", 401);

  const body = await parseJson(request);
  const assetId = body?.assetId;
  if (!isUuid(assetId)) return jsonError("Invalid assetId", 400);

  const [asset] = await db.select().from(mediaAssets).where(eq(mediaAssets.id, assetId)).limit(1);
  if (!asset) return jsonError("Asset not found", 404);
  if (asset.uploadedBy !== user.id && !canManageAnyChurch(user)) return jsonError("Forbidden", 403);

  const provider = getStorageProvider();
  const info = await provider.verifyObject(asset.storageKey);
  if (!info.exists || info.sizeBytes < 1) {
    await db.update(mediaAssets).set({ status: "failed", updatedAt: new Date() }).where(eq(mediaAssets.id, assetId));
    return jsonError("Uploaded object was not found in storage", 404);
  }
  if (info.sizeBytes !== asset.sizeBytes && Math.abs(info.sizeBytes - asset.sizeBytes) > 1024) {
    return jsonError("Uploaded size does not match the declared size", 400);
  }

  const [updated] = await db
    .update(mediaAssets)
    .set({ status: "verified", sizeBytes: info.sizeBytes, updatedAt: new Date() })
    .where(eq(mediaAssets.id, assetId))
    .returning();

  await audit(user, "upload.verify", "media_asset", assetId, { sizeBytes: info.sizeBytes, provider: provider.name }, clientIp(request));
  return jsonOk({ asset: updated, streamUrl: `/api/media/${updated.id}/stream` });
}
