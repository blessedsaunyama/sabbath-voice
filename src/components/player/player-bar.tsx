"use client";

import * as React from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronUp,
  Download,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { PLAYER_RATES, usePlayer } from "./player-provider";
import { cn, formatDuration } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export function PlayerBar() {
  const player = usePlayer();
  const [slider, setSlider] = React.useState(0);
  const draggingRef = React.useRef(false);

  React.useEffect(() => {
    if (!draggingRef.current) setSlider(player.duration ? (player.currentTime / player.duration) * 100 : 0);
  }, [player.currentTime, player.duration]);

  if (!player.current) return null;

  const duration = player.duration || player.current.durationSeconds || 0;

  return (
    <>
      {player.expanded && <ExpandedPlayer />}
      <div
        role="region"
        aria-label="Audio player"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card/95 backdrop-blur-md shadow-[0_-8px_30px_-20px_rgba(22,32,58,.45)]"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      >
        <div className="sv-container py-2.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => player.setExpanded(!player.expanded)}
              aria-label={player.expanded ? "Collapse player" : "Expand player"}
              className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-chip"
            >
              {player.current.coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={player.current.coverUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="flex h-full w-full items-center justify-center sv-serif text-lg font-bold text-green">
                  SV
                </span>
              )}
            </button>
            <div className="min-w-0 flex-1">
              <button
                type="button"
                onClick={() => player.setExpanded(true)}
                className="block max-w-full truncate text-left text-sm font-semibold text-ink hover:underline"
              >
                {player.current.title}
              </button>
              <p className="truncate text-xs text-muted">
                {player.current.presenter || "Sabbath Voice"}
                {player.error ? ` · ${player.error}` : ""}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon" className="hidden sm:inline-flex" onClick={() => player.skip(-15)} aria-label="Back 15 seconds">
                <RotateCcw className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                className="h-11 w-11 rounded-full"
                onClick={player.toggle}
                aria-label={player.isPlaying ? "Pause" : "Play"}
              >
                {player.loading ? <Loader2 className="h-5 w-5 animate-spin" /> : player.isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 translate-x-0.5" />}
              </Button>
              <Button variant="ghost" size="icon" className="hidden sm:inline-flex" onClick={() => player.skip(15)} aria-label="Forward 15 seconds">
                <RotateCw className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="hidden md:inline-flex font-bold"
                onClick={() => {
                  const idx = PLAYER_RATES.indexOf(player.rate as (typeof PLAYER_RATES)[number]);
                  player.setRate(PLAYER_RATES[(idx + 1) % PLAYER_RATES.length]);
                }}
                aria-label="Change playback speed"
              >
                {player.rate}×
              </Button>
              <Button variant="ghost" size="icon" onClick={() => player.setExpanded(!player.expanded)} aria-label={player.expanded ? "Collapse" : "Expand"}>
                {player.expanded ? <ChevronDown className="h-5 w-5" /> : <ChevronUp className="h-5 w-5" />}
              </Button>
            </div>
          </div>
          <div className="mt-2 flex items-center gap-2 text-[11px] tabular-nums text-muted">
            <span className="w-10">{formatDuration(player.currentTime)}</span>
            <input
              type="range"
              min={0}
              max={100}
              step={0.1}
              value={slider}
              aria-label="Seek audio"
              className="h-1.5 w-full cursor-pointer accent-green"
              onPointerDown={() => { draggingRef.current = true; }}
              onPointerUp={() => { draggingRef.current = false; }}
              onChange={(e) => {
                const pct = Number(e.target.value);
                setSlider(pct);
                if (duration) player.seek((pct / 100) * duration);
              }}
            />
            <span className="w-10 text-right">{formatDuration(duration)}</span>
          </div>
        </div>
      </div>
    </>
  );
}

function ExpandedPlayer() {
  const player = usePlayer();
  if (!player.current) return null;
  const duration = player.duration || player.current.durationSeconds || 0;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-gradient-to-b from-navy via-indigo to-navy text-white">
      <div className="sv-container flex min-h-dvh flex-col py-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber">Sabbath Voice</p>
            <p className="text-xs text-white/65">Now listening</p>
          </div>
          <Button variant="ghost" size="icon" className="text-white hover:bg-white/10" onClick={() => player.setExpanded(false)} aria-label="Close expanded player">
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="mx-auto my-6 w-full max-w-sm">
          <div className="aspect-square w-full overflow-hidden rounded-3xl border border-white/15 bg-white/5 shadow-2xl">
            {player.current.coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={player.current.coverUrl} alt={player.current.title} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-amber">
                <span className="sv-serif text-6xl font-bold">SV</span>
                <span className="text-xs uppercase tracking-widest text-white/60">The Word · The Message · The Voice</span>
              </div>
            )}
          </div>
        </div>

        <div className="mx-auto w-full max-w-lg space-y-5 pb-8">
          <div>
            <h2 className="sv-serif text-2xl font-bold leading-snug">{player.current.title}</h2>
            <p className="mt-1 text-sm text-white/75">
              {player.current.presenter}
              {player.current.church ? ` · ${player.current.church}` : ""}
            </p>
            {player.error && (
              <p role="alert" className="mt-3 rounded-xl bg-red-500/20 px-3 py-2 text-sm text-red-100">{player.error}</p>
            )}
          </div>

          <div>
            <input
              type="range"
              min={0}
              max={duration || 1}
              step={1}
              value={Math.min(player.currentTime, duration || 1)}
              aria-label="Seek audio"
              className="w-full cursor-pointer accent-amber"
              onChange={(e) => player.seek(Number(e.target.value))}
            />
            <div className="flex justify-between text-xs tabular-nums text-white/70">
              <span>{formatDuration(player.currentTime)}</span>
              <span>{formatDuration(duration)}</span>
            </div>
          </div>

          <div className="flex items-center justify-center gap-5">
            <Button variant="ghost" size="icon" className="text-white hover:bg-white/10" onClick={() => player.skip(-15)} aria-label="Back 15 seconds">
              <RotateCcw className="h-6 w-6" />
            </Button>
            <Button
              size="icon"
              className="h-16 w-16 rounded-full bg-amber text-navy hover:bg-amber/90"
              onClick={player.toggle}
              aria-label={player.isPlaying ? "Pause" : "Play"}
            >
              {player.loading ? <Loader2 className="h-7 w-7 animate-spin" /> : player.isPlaying ? <Pause className="h-7 w-7" /> : <Play className="h-7 w-7 translate-x-0.5" />}
            </Button>
            <Button variant="ghost" size="icon" className="text-white hover:bg-white/10" onClick={() => player.skip(15)} aria-label="Forward 15 seconds">
              <RotateCw className="h-6 w-6" />
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/5 p-3">
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon" className="text-white hover:bg-white/10" onClick={player.toggleMute} aria-label={player.muted ? "Unmute" : "Mute"}>
                {player.muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
              </Button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={player.muted ? 0 : player.volume}
                aria-label="Volume"
                className="w-24 cursor-pointer accent-amber"
                onChange={(e) => player.setVolume(Number(e.target.value))}
              />
            </div>
            <div className="flex items-center gap-1">
              {PLAYER_RATES.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => player.setRate(r)}
                  aria-pressed={player.rate === r}
                  className={cn("rounded-lg px-2 py-1 text-xs font-semibold", player.rate === r ? "bg-amber text-navy" : "text-white/70 hover:bg-white/10")}
                >
                  {r}×
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-center gap-3 text-sm">
            {player.current.allowDownload && (
              <a href={player.current.audioAssetId ? `/api/media/${player.current.audioAssetId}/stream?download=1` : player.current.audioUrl} className="inline-flex items-center gap-1.5 text-white/75 hover:text-amber" title="Download audio">
                <Download className="h-4 w-4" /> Download
              </a>
            )}
            <Link href={`/sermons/${player.current.slug}`} className="text-white/75 hover:text-amber">
              Sermon details
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
