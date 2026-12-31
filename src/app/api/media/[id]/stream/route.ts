import { eq, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { mediaAssets, sermons } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { canManageAnyChurch } from "@/lib/permissions";
import { isUuid, jsonError } from "@/lib/api";
import { serveStorageObject } from "@/lib/media-serve";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Invalid media id", 400);

  const [asset] = await db.select().from(mediaAssets).where(eq(mediaAssets.id, id)).limit(1);
  if (!asset || asset.status === "deleted" || asset.status === "failed") return jsonError("Media not found", 404);

  const user = await getCurrentUser();
  const isOwner = Boolean(user && (user.id === asset.uploadedBy || canManageAnyChurch(user)));
  const url = new URL(request.url);
  const wantsDownload = url.searchParams.get("download") === "1";

  const [linkedSermon] = await db
    .select({ id: sermons.id, status: sermons.status, allowDownload: sermons.allowDownload })
    .from(sermons)
    .where(
      or(
        eq(sermons.audioAssetId, id),
        eq(sermons.videoAssetId, id),
        eq(sermons.coverAssetId, id),
      ),
    )
    .limit(1);

  const publiclyReadable = asset.kind === "image" || linkedSermon?.status === "published";
  if (!publiclyReadable && !isOwner) return jsonError("Media not found", 404);
  if (wantsDownload && linkedSermon && !linkedSermon.allowDownload && !isOwner) {
    return jsonError("Download is not permitted for this sermon", 403);
  }

  return serveStorageObject(asset.storageKey, request, {
    download: wantsDownload,
    fileName: asset.fileName,
    knownSize: asset.sizeBytes > 0 ? asset.sizeBytes : undefined,
    cacheSeconds: asset.kind === "image" ? 86400 : 3600,
  });
}
