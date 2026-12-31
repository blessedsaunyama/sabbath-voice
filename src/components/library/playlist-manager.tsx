"use client";

import * as React from "react";
import { ListMusic, Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Playlist = { id: string; title: string; description: string; isPublic: boolean; sermonIds: string[] };

export function PlaylistManager({ initial }: { initial: Playlist[] }) {
  const [items, setItems] = React.useState(initial);
  const [title, setTitle] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch("/api/playlists")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (Array.isArray(d)) setItems(d); })
      .catch(() => {});
  }, []);

  async function refresh() {
    const res = await fetch("/api/playlists");
    if (res.ok) setItems(await res.json());
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (title.trim().length < 2) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/playlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim(), description: "" }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "Could not create playlist");
      }
      setTitle("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create playlist");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this playlist?")) return;
    await fetch(`/api/playlists/${id}`, { method: "DELETE" });
    await refresh();
  }

  return (
    <div className="space-y-4">
      <form onSubmit={create} className="flex flex-wrap gap-2">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New playlist name" className="max-w-xs" required minLength={2} />
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Create playlist
        </Button>
      </form>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((p) => (
          <div key={p.id} className="sv-card flex items-center gap-3 p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-chip text-green"><ListMusic className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-ink">{p.title}</p>
              <p className="text-xs text-muted">{p.sermonIds.length} {p.sermonIds.length === 1 ? "message" : "messages"}</p>
            </div>
            <Button variant="ghost" size="icon" aria-label={`Delete ${p.title}`} onClick={() => remove(p.id)}>
              <Trash2 className="h-4 w-4 text-red-600" />
            </Button>
          </div>
        ))}
        {!items.length && <p className="text-sm text-muted">No playlists yet. Create one to organize your favourite messages.</p>}
      </div>
    </div>
  );
}
