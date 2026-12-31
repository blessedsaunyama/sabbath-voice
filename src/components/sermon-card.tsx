"use client";

import * as React from "react";
import Link from "next/link";
import { Bookmark, Play, Pause, Loader2 } from "lucide-react";
import type { SermonCard as SermonCardType } from "@/lib/queries";
import { toPlayerTrack } from "@/lib/player-track";
import { usePlayer } from "@/components/player/player-provider";
import { cn, formatDuration, languageName } from "@/lib/utils";

export function SermonCard({
  sermon,
  queue,
  compact = false,
  progress,
}: {
  sermon: SermonCardType;
  queue?: SermonCardType[];
  compact?: boolean;
  progress?: number;
}) {
  const player = usePlayer();
  const track = React.useMemo(() => toPlayerTrack(sermon), [sermon]);
  const isCurrent = player.current?.id === sermon.id;
  const [bookmarked, setBookmarked] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    fetch(`/api/sermons/${sermon.id}/bookmark`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (active && d) setBookmarked(Boolean(d.bookmarked)); })
      .catch(() => {});
    return () => { active = false; };
  }, [sermon.id]);

  async function toggleBookmark() {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/sermons/${sermon.id}/bookmark`, { method: "POST" });
      if (res.status === 401) {
        window.location.href = "/login?next=" + encodeURIComponent(window.location.pathname);
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setBookmarked(Boolean(data.bookmarked));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className={cn("sv-card group flex", compact ? "gap-3 p-3" : "flex-col")}>
      <div className={cn("relative shrink-0 overflow-hidden", compact ? "h-20 w-20 rounded-xl" : "aspect-[16/10] w-full")}>
        {sermon.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={sermon.coverUrl} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-navy via-indigo to-terracotta">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icons/favicon.svg" alt="" className="h-14 w-14 rounded-2xl opacity-90" />
          </div>
        )}
        {track && (
          <button
            type="button"
            onClick={() => player.playTrack(track, { queue: queue ? queue.map((s) => toPlayerTrack(s)).filter((t): t is NonNullable<typeof t> => Boolean(t)) : undefined })}
            aria-label={isCurrent && player.isPlaying ? `Pause ${sermon.title}` : `Play ${sermon.title}`}
            className="absolute bottom-2 right-2 flex h-11 w-11 items-center justify-center rounded-full bg-green text-white shadow-lg transition-transform hover:scale-105"
          >
            {isCurrent && player.loading ? <Loader2 className="h-5 w-5 animate-spin" /> : isCurrent && player.isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 translate-x-0.5" />}
          </button>
        )}
        {typeof progress === "number" && progress > 0 && progress < 100 && (
          <div className="absolute inset-x-0 bottom-0 h-1 bg-white/30">
            <div className="h-full bg-amber" style={{ width: `${Math.min(100, progress)}%` }} />
          </div>
        )}
      </div>

      <div className={cn("flex min-w-0 flex-1 flex-col", compact ? "justify-center" : "p-4")}>
        <div className="flex items-start justify-between gap-2">
          <Link href={`/sermons/${sermon.slug}`} className="sv-serif line-clamp-2 text-base font-semibold leading-snug text-ink hover:text-green">
            {sermon.title}
          </Link>
          <button
            type="button"
            onClick={toggleBookmark}
            aria-label={bookmarked ? "Remove bookmark" : "Bookmark sermon"}
            aria-pressed={bookmarked}
            className="shrink-0 rounded-lg p-1 text-muted hover:text-gold"
          >
            <Bookmark className={cn("h-4 w-4", bookmarked && "fill-gold text-gold")} />
          </button>
        </div>
        <p className="mt-1 truncate text-sm text-muted">
          {sermon.presenter?.name || "Unknown presenter"}
          {sermon.church ? ` · ${sermon.church.name}` : ""}
        </p>
        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3 text-xs text-muted">
          {sermon.categories.slice(0, 2).map((c) => (
            <span key={c.id} className="rounded-full bg-chip px-2 py-0.5 font-medium text-ink">{c.name}</span>
          ))}
          <span className="ml-auto whitespace-nowrap">
            {languageName(sermon.language)} · {formatDuration(sermon.durationSeconds)}
          </span>
        </div>
      </div>
    </article>
  );
}
