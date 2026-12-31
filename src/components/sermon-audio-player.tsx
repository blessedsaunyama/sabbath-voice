"use client";

import * as React from "react";
import { Loader2, Pause, Play, RotateCcw, RotateCw, Volume2 } from "lucide-react";
import { PLAYER_RATES, usePlayer } from "@/components/player/player-provider";
import { toPlayerTrack } from "@/lib/player-track";
import { cn, formatDuration } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export function SermonAudioPlayer({ sermon }: { sermon: Parameters<typeof toPlayerTrack>[0] & { audioUrl: string } }) {
  const player = usePlayer();
  const track = React.useMemo(() => toPlayerTrack(sermon), [sermon]);
  if (!track) return null;
  const isCurrent = player.current?.id === track.id;
  const duration = isCurrent ? player.duration || track.durationSeconds : track.durationSeconds;
  const time = isCurrent ? player.currentTime : 0;

  return (
    <div className="rounded-2xl border border-line bg-card p-5">
      <div className="flex flex-wrap items-center gap-4">
        <Button
          size="icon"
          className="h-14 w-14 shrink-0 rounded-full"
          onClick={() => player.playTrack(track)}
          aria-label={isCurrent && player.isPlaying ? "Pause sermon" : "Play sermon"}
        >
          {isCurrent && player.loading ? <Loader2 className="h-6 w-6 animate-spin" /> : isCurrent && player.isPlaying ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6 translate-x-0.5" />}
        </Button>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-widest text-gold">Listen now</p>
          <p className="truncate sv-serif text-lg font-semibold text-ink">{sermon.title}</p>
          <p className="text-xs text-muted">
            {isCurrent ? `${formatDuration(time)} / ${formatDuration(duration)}` : `${formatDuration(track.durationSeconds)} · ${sermon.presenter?.name || "Sabbath Voice"}`}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={() => { if (!isCurrent) player.playTrack(track, { startAt: 0 }); player.skip(-15); }} aria-label="Back 15 seconds">
            <RotateCcw className="h-5 w-5" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => { if (!isCurrent) player.playTrack(track, { startAt: 0 }); player.skip(15); }} aria-label="Forward 15 seconds">
            <RotateCw className="h-5 w-5" />
          </Button>
        </div>
      </div>

      <input
        type="range"
        min={0}
        max={duration || 1}
        step={1}
        value={Math.min(time, duration || 1)}
        aria-label="Seek sermon"
        className="mt-5 w-full cursor-pointer accent-green"
        onChange={(e) => {
          const seconds = Number(e.target.value);
          if (!isCurrent) player.playTrack(track, { startAt: seconds });
          else player.seek(seconds);
        }}
      />
      <div className="mt-1 flex items-center justify-between text-xs tabular-nums text-muted">
        <span>{formatDuration(time)}</span>
        <span>{formatDuration(duration)}</span>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <div className="flex items-center gap-1.5 text-xs text-muted">
          <Volume2 className="h-4 w-4" /> Playback speed
        </div>
        <div className="flex items-center gap-1">
          {PLAYER_RATES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => player.setRate(r)}
              aria-pressed={player.rate === r}
              className={cn("rounded-lg px-2.5 py-1 text-xs font-semibold", player.rate === r ? "bg-green text-white" : "bg-chip text-ink hover:opacity-80")}
            >
              {r}×
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
