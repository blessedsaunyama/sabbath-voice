import type { mediaAssets } from "@/db/schema";

export type MediaAssetRow = typeof mediaAssets.$inferSelect;

export type MediaUrlInfo = {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  durationSeconds: number | null;
  url: string;
  downloadUrl: string;
};

export function mediaUrls(asset: MediaAssetRow | null | undefined): MediaUrlInfo | null {
  if (!asset || asset.status === "deleted" || asset.status === "failed") return null;
  return {
    id: asset.id,
    fileName: asset.fileName,
    mimeType: asset.mimeType,
    sizeBytes: asset.sizeBytes,
    durationSeconds: asset.durationSeconds,
    url: `/api/media/${asset.id}/stream`,
    downloadUrl: `/api/media/${asset.id}/stream?download=1`,
  };
}

export function assetSrc(assetId: string | null | undefined): string | null {
  return assetId ? `/api/media/${assetId}/stream` : null;
}
