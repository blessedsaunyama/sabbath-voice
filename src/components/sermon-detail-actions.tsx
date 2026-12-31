"use client";

import * as React from "react";
import { Bookmark, Check, Download, Heart, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function SermonDetailActions({
  sermonId,
  title,
  audioAssetId,
  audioUrl,
  allowDownload,
  initialLikeCount,
}: {
  sermonId: string;
  title: string;
  audioAssetId: string | null;
  audioUrl: string;
  allowDownload: boolean;
  initialLikeCount: number;
}) {
  const [liked, setLiked] = React.useState(false);
  const [likes, setLikes] = React.useState(initialLikeCount);
  const [bookmarked, setBookmarked] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    Promise.all([
      fetch(`/api/sermons/${sermonId}/like`).then((r) => (r.ok ? r.json() : null)),
      fetch(`/api/sermons/${sermonId}/bookmark`).then((r) => (r.ok ? r.json() : null)),
    ]).then(([l, b]) => {
      if (!active) return;
      if (l) { setLiked(Boolean(l.liked)); setLikes(Number(l.likeCount ?? initialLikeCount)); }
      if (b) setBookmarked(Boolean(b.bookmarked));
    }).catch(() => {});
    return () => { active = false; };
  }, [sermonId, initialLikeCount]);

  async function toggle(kind: "like" | "bookmark") {
    const res = await fetch(`/api/sermons/${sermonId}/${kind}`, { method: "POST" });
    if (res.status === 401) {
      window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
      return;
    }
    if (!res.ok) return;
    const data = await res.json();
    if (kind === "like") { setLiked(Boolean(data.liked)); setLikes(Number(data.likeCount)); }
    else setBookmarked(Boolean(data.bookmarked));
  }

  async function share() {
    const url = typeof window !== "undefined" ? window.location.href : "";
    if (navigator.share) {
      try { await navigator.share({ title, url }); return; } catch {}
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {}
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant={liked ? "default" : "outline"} size="sm" onClick={() => toggle("like")} aria-pressed={liked}>
        <Heart className={cn("h-4 w-4", liked && "fill-current")} /> {likes}
      </Button>
      <Button variant={bookmarked ? "default" : "outline"} size="sm" onClick={() => toggle("bookmark")} aria-pressed={bookmarked}>
        <Bookmark className={cn("h-4 w-4", bookmarked && "fill-current")} /> {bookmarked ? "Saved" : "Save"}
      </Button>
      <Button variant="outline" size="sm" onClick={share}>
        {copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />} {copied ? "Copied" : "Share"}
      </Button>
      {allowDownload && (
        <Button asChild variant="outline" size="sm">
          <a href={audioAssetId ? `/api/media/${audioAssetId}/stream?download=1` : audioUrl} download>
            <Download className="h-4 w-4" /> Download
          </a>
        </Button>
      )}
    </div>
  );
}
