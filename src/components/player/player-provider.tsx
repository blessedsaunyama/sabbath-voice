"use client";

import * as React from "react";

export type PlayerTrack = {
  id: string;
  slug: string;
  title: string;
  presenter: string | null;
  church: string | null;
  coverUrl: string | null;
  audioUrl: string;
  audioAssetId?: string;
  durationSeconds: number;
  allowDownload: boolean;
};

type PlayerState = {
  current: PlayerTrack | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  rate: number;
  loading: boolean;
  error: string | null;
  expanded: boolean;
  queue: PlayerTrack[];
};

type PlayerContextValue = PlayerState & {
  playTrack: (track: PlayerTrack, options?: { startAt?: number; queue?: PlayerTrack[] }) => void;
  toggle: () => void;
  seek: (seconds: number) => void;
  skip: (delta: number) => void;
  setRate: (rate: number) => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  setExpanded: (expanded: boolean) => void;
  clearError: () => void;
};

const PLAYER_RATES = [0.75, 1, 1.25, 1.5, 2] as const;
const PROGRESS_KEY = "sv_progress_v1";
const VOLUME_KEY = "sv_volume_v1";

const PlayerContext = React.createContext<PlayerContextValue | null>(null);

type StoredProgress = Record<string, { position: number; duration: number; updatedAt: number; completed?: boolean }>;

function readLocalProgress(): StoredProgress {
  try {
    return JSON.parse(localStorage.getItem(PROGRESS_KEY) || "{}") as StoredProgress;
  } catch {
    return {};
  }
}

function writeLocalProgress(id: string, position: number, duration: number, completed = false) {
  try {
    const all = readLocalProgress();
    all[id] = { position, duration, updatedAt: Date.now(), completed };
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(all));
  } catch {
    // storage may be unavailable in private mode
  }
}

export function usePlayerProgress(id: string): { position: number; completed?: boolean } | null {
  const [item, setItem] = React.useState<{ position: number; completed?: boolean } | null>(null);
  React.useEffect(() => {
    const all = readLocalProgress();
    setItem(all[id] ?? null);
  }, [id]);
  return item;
}

export function PlayerProvider({
  children,
  authenticated,
}: {
  children: React.ReactNode;
  authenticated: boolean;
}) {
  const audioRef = React.useRef<HTMLAudioElement | null>(null);
  const lastDbSyncRef = React.useRef(0);
  const syncTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const authRef = React.useRef(authenticated);
  React.useEffect(() => {
    authRef.current = authenticated;
  }, [authenticated]);

  const [state, setState] = React.useState<PlayerState>({
    current: null,
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    volume: 1,
    muted: false,
    rate: 1,
    loading: false,
    error: null,
    expanded: false,
    queue: [],
  });

  const patch = React.useCallback((updates: Partial<PlayerState>) => {
    setState((prev) => ({ ...prev, ...updates }));
  }, []);

  const syncProgress = React.useCallback((track: PlayerTrack, position: number, duration: number, completed = false) => {
    writeLocalProgress(track.id, position, duration, completed);
    if (!authRef.current) return;
    const body = JSON.stringify({
      positionSeconds: Math.floor(position),
      durationSeconds: Math.floor(duration),
      completed,
    });
    fetch(`/api/sermons/${track.id}/progress`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {
      // Offline or transient failure; local progress is already saved.
    });
    lastDbSyncRef.current = Date.now();
  }, []);

  const scheduleSync = React.useCallback(
    (track: PlayerTrack, position: number, duration: number, force = false) => {
      if (!force && Date.now() - lastDbSyncRef.current < 10_000) return;
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      syncTimerRef.current = setTimeout(() => syncProgress(track, position, duration), force ? 0 : 2_000);
    },
    [syncProgress],
  );

  const playTrack = React.useCallback(
    (track: PlayerTrack, options?: { startAt?: number; queue?: PlayerTrack[] }) => {
      const audio = audioRef.current;
      if (!audio) return;
      if (state.current?.id === track.id && options?.startAt === undefined) {
        if (audio.paused) void audio.play().catch(() => patch({ error: "Unable to start playback." }));
        else audio.pause();
        return;
      }

      const stored = readLocalProgress()[track.id];
      const startAt = options?.startAt ?? (stored && !stored.completed && stored.position > 3 ? stored.position : 0);

      patch({
        current: track,
        queue: options?.queue ?? state.queue,
        loading: true,
        error: null,
        currentTime: startAt,
        duration: track.durationSeconds || 0,
        isPlaying: false,
      });
      audio.src = track.audioUrl;
      audio.playbackRate = state.rate;
      audio.volume = state.volume;
      audio.muted = state.muted;

      const onReady = () => {
        if (startAt > 0 && Number.isFinite(audio.duration)) {
          audio.currentTime = Math.min(startAt, Math.max(0, audio.duration - 1));
        }
        void audio.play().catch((err: unknown) => {
          const msg = err instanceof Error ? err.message : "Playback was blocked by your browser.";
          patch({ loading: false, error: msg, isPlaying: false });
        });
      };
      audio.addEventListener("loadedmetadata", onReady, { once: true });
      audio.load();

      if ("mediaSession" in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: track.title,
          artist: track.presenter || "Sabbath Voice",
          album: track.church || "Sermon",
          artwork: track.coverUrl ? [{ src: new URL(track.coverUrl, window.location.origin).toString() }] : [],
        });
      }
      void fetch(`/api/sermons/${track.id}/view`, { method: "POST", keepalive: true }).catch(() => {});
    },
    [patch, state.current?.id, state.queue, state.rate, state.volume, state.muted],
  );

  const toggle = React.useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !state.current) return;
    if (audio.paused) {
      void audio.play().catch(() => patch({ error: "Unable to start playback." }));
    } else {
      audio.pause();
      scheduleSync(state.current, audio.currentTime, audio.duration || state.current.durationSeconds, true);
    }
  }, [patch, scheduleSync, state.current]);

  const seek = React.useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration)) return;
    audio.currentTime = Math.max(0, Math.min(seconds, audio.duration));
    patch({ currentTime: audio.currentTime });
  }, [patch]);

  const skip = React.useCallback((delta: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    seek(audio.currentTime + delta);
  }, [seek]);

  const setRate = React.useCallback(
    (rate: number) => {
      const next = PLAYER_RATES.includes(rate as (typeof PLAYER_RATES)[number]) ? rate : 1;
      if (audioRef.current) audioRef.current.playbackRate = next;
      patch({ rate: next });
    },
    [patch],
  );

  const setVolume = React.useCallback(
    (volume: number) => {
      const v = Math.max(0, Math.min(1, volume));
      if (audioRef.current) {
        audioRef.current.volume = v;
        audioRef.current.muted = v === 0;
      }
      try {
        localStorage.setItem(VOLUME_KEY, String(v));
      } catch {}
      patch({ volume: v, muted: v === 0 });
    },
    [patch],
  );

  const toggleMute = React.useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = !audio.muted;
    patch({ muted: audio.muted });
  }, [patch]);

  React.useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(VOLUME_KEY));
      if (Number.isFinite(saved) && saved >= 0 && saved <= 1) {
        if (audioRef.current) audioRef.current.volume = saved;
        patch({ volume: saved, muted: saved === 0 });
      }
    } catch {}
  }, [patch]);

  // Wire HTMLAudioElement events once
  React.useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onPlaying = () => patch({ isPlaying: true, loading: false, error: null });
    const onPause = () => patch({ isPlaying: false });
    const onWaiting = () => patch({ loading: true });
    const onCanPlay = () => patch({ loading: false });
    const onDuration = () => patch({ duration: Number.isFinite(audio.duration) ? audio.duration : 0 });
    const onError = () => patch({ error: "This audio could not be loaded. Please try again.", loading: false, isPlaying: false });
    const onTime = () => {
      const t = audio.currentTime;
      patch({ currentTime: t });
      const track = state.current;
      if (track) scheduleSync(track, t, Number.isFinite(audio.duration) ? audio.duration : track.durationSeconds);
    };
    const onEnded = () => {
      const track = state.current;
      if (track) {
        syncProgress(track, Number.isFinite(audio.duration) ? audio.duration : track.durationSeconds, Number.isFinite(audio.duration) ? audio.duration : track.durationSeconds, true);
      }
      const next = state.queue[state.queue.findIndex((q) => q.id === track?.id) + 1];
      if (next) playTrack(next);
      else patch({ isPlaying: false });
    };
    const onPageHide = () => {
      if (state.current) {
        syncProgress(state.current, audio.currentTime, Number.isFinite(audio.duration) ? audio.duration : state.current.durationSeconds);
      }
    };

    audio.addEventListener("playing", onPlaying);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("waiting", onWaiting);
    audio.addEventListener("canplay", onCanPlay);
    audio.addEventListener("durationchange", onDuration);
    audio.addEventListener("error", onError);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("ended", onEnded);
    window.addEventListener("pagehide", onPageHide);

    if ("mediaSession" in navigator) {
      navigator.mediaSession.setActionHandler("play", () => void audio.play().catch(() => {}));
      navigator.mediaSession.setActionHandler("pause", () => audio.pause());
      navigator.mediaSession.setActionHandler("seekbackward", () => { audio.currentTime = Math.max(0, audio.currentTime - 15); });
      navigator.mediaSession.setActionHandler("seekforward", () => { audio.currentTime = audio.currentTime + 15; });
      navigator.mediaSession.setActionHandler("seekto", (details) => {
        if (typeof details.seekTime === "number") audio.currentTime = details.seekTime;
      });
    }

    return () => {
      audio.removeEventListener("playing", onPlaying);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("waiting", onWaiting);
      audio.removeEventListener("canplay", onCanPlay);
      audio.removeEventListener("durationchange", onDuration);
      audio.removeEventListener("error", onError);
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("ended", onEnded);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [patch, playTrack, scheduleSync, state.current, state.queue, syncProgress]);

  const value: PlayerContextValue = {
    ...state,
    playTrack,
    toggle,
    seek,
    skip,
    setRate,
    setVolume,
    toggleMute,
    setExpanded: (expanded) => patch({ expanded }),
    clearError: () => patch({ error: null }),
  };

  return (
    <PlayerContext.Provider value={value}>
      <audio ref={audioRef} preload="metadata" className="hidden" aria-hidden="true" />
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer(): PlayerContextValue {
  const ctx = React.useContext(PlayerContext);
  if (!ctx) throw new Error("usePlayer must be used inside PlayerProvider");
  return ctx;
}

export { PLAYER_RATES };
