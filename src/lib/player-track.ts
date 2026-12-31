import type { PlayerTrack } from "@/components/player/player-provider";

export type PlayableSermon = {
  id: string;
  slug: string;
  title: string;
  description?: string;
  durationSeconds: number;
  coverUrl: string | null;
  audioUrl: string | null;
  allowDownload: boolean;
  presenter?: { name: string } | null;
  church?: { name: string } | null;
};

export function toPlayerTrack(sermon: PlayableSermon): PlayerTrack | null {
  if (!sermon.audioUrl) return null;
  const assetId = sermon.audioUrl.split("/").pop();
  return {
    id: sermon.id,
    slug: sermon.slug,
    title: sermon.title,
    presenter: sermon.presenter?.name ?? null,
    church: sermon.church?.name ?? null,
    coverUrl: sermon.coverUrl,
    audioUrl: sermon.audioUrl,
    audioAssetId: assetId,
    durationSeconds: sermon.durationSeconds,
    allowDownload: sermon.allowDownload,
  };
}
