"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { UploadField } from "@/components/ui/upload-field";
import { formatDate } from "@/lib/utils";

type Sermon = {
  id: string; title: string; status: string; sermonDate: string | null; publishedAt: string | null;
  viewCount: number; playCount: number; reviewNote: string; description: string; language: string;
  audioAssetId: string | null; coverAssetId: string | null; seriesId?: string | null; durationSeconds: number;
  allowDownload: boolean; distributionLicense: string; categoryIds?: string[]; bibleReferenceIds?: string[];
};
type Series = { id: string; title: string; description: string };
type Category = { id: string; name: string };
type BibleRef = { id: string; label: string; book: string; chapter: number; verseStart: number; verseEnd: number | null };
type Overview = {
  presenter: { id: string; name: string; title: string; biography: string } | null;
  counts: { total: number; published: number; pending: number; drafts: number; changesRequested: number; rejected: number; series: number; totalViews: number; totalPlays: number };
  sermons: Sermon[];
  series: Series[];
  categories: Category[];
  bibleReferences: BibleRef[];
};

const STATUS_LABELS: Record<string, string> = {
  draft: "Draft", pending_review: "Pending review", changes_requested: "Changes requested", published: "Published", rejected: "Rejected", archived: "Archived",
};
const STATUS_CLASS: Record<string, string> = {
  draft: "bg-stone-100 text-stone-700", pending_review: "bg-amber-100 text-amber-800",
  changes_requested: "bg-orange-100 text-orange-800", published: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-700", archived: "bg-stone-100 text-stone-500",
};

const emptyForm = () => ({
  title: "", description: "", sermonDate: "", language: "en", venue: "",
  audioAssetId: null as string | null, coverAssetId: null as string | null,
  seriesId: "" as string, episodeNumber: "" as string,
  categoryIds: [] as string[], bibleReferenceIds: [] as string[],
  allowDownload: true, distributionLicense: "all_rights_reserved",
  durationSeconds: 0,
});

export function PresenterDashboard({ name }: { name: string }) {
  const [data, setData] = React.useState<Overview | null>(null);
  const [tab, setTab] = React.useState<"overview" | "sermons" | "upload" | "series" | "analytics">("overview");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [form, setForm] = React.useState(emptyForm());
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [seriesForm, setSeriesForm] = React.useState({ title: "", description: "" });

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/presenter/overview", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load");
      setData(json);
    } catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }
  React.useEffect(() => { void load(); }, []);

  function set<K extends keyof ReturnType<typeof emptyForm>>(k: K, v: ReturnType<typeof emptyForm>[K]) { setForm((f) => ({ ...f, [k]: v })); }
  function toggleId(key: "categoryIds" | "bibleReferenceIds", id: string) {
    setForm((f) => ({ ...f, [key]: f[key].includes(id) ? f[key].filter((x) => x !== id) : [...f[key], id] }));
  }
  function startEdit(s: Sermon) {
    setEditingId(s.id);
    setForm({
      title: s.title, description: s.description || "", sermonDate: s.sermonDate || "", language: s.language || "en",
      venue: (s as any).venue || "", audioAssetId: s.audioAssetId, coverAssetId: s.coverAssetId,
      seriesId: (s as any).seriesId || "", episodeNumber: "", categoryIds: [], bibleReferenceIds: [],
      allowDownload: s.allowDownload, distributionLicense: s.distributionLicense || "all_rights_reserved",
      durationSeconds: s.durationSeconds || 0,
    });
    setTab("upload");
    setNotice(null);
  }
  function resetForm() { setEditingId(null); setForm(emptyForm()); }

  async function saveSermon(status: "draft" | "pending_review") {
    setSaving(true); setError(null); setNotice(null);
    try {
      const payload = {
        ...form,
        seriesId: form.seriesId || null,
        episodeNumber: form.episodeNumber ? Number(form.episodeNumber) : null,
        sermonDate: form.sermonDate || null,
        status,
      };
      const url = editingId ? `/api/presenter/sermons/${editingId}` : "/api/presenter/sermons";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Could not save sermon");
      setNotice(status === "pending_review" ? "Sermon submitted for review." : "Draft saved.");
      resetForm();
      await load();
      setTab("sermons");
    } catch (e: any) { setError(e.message); }
    finally { setSaving(false); }
  }

  async function createSeries(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setError(null);
    try {
      const res = await fetch("/api/presenter/series", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(seriesForm) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Could not create series");
      setSeriesForm({ title: "", description: "" });
      await load();
      setNotice("Series created.");
    } catch (e: any) { setError(e.message); }
    finally { setSaving(false); }
  }

  if (loading) return <div className="sv-container py-16 text-muted">Loading presenter dashboard...</div>;
  if (!data) return <div className="sv-container py-16 text-red-600">{error || "Could not load dashboard."}</div>;

  const tabs = [
    ["overview", "Overview"], ["sermons", "My sermons"], ["upload", editingId ? "Edit sermon" : "Upload sermon"], ["series", "My series"], ["analytics", "Analytics"],
  ] as const;

  return (
    <div className="sv-container py-10">
      <div className="sv-gold-rule" />
      <p className="mt-4 text-xs font-semibold uppercase tracking-[0.22em] text-gold">Presenter</p>
      <h1 className="sv-serif mt-2 text-3xl font-bold text-ink">Welcome, {name}</h1>
      <p className="mt-2 text-sm text-muted">Manage your sermons, submit for review, and track your published messages. Only administrators can publish sermons.</p>

      <div className="mt-6 flex flex-wrap gap-2">
        {tabs.map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)} className={`rounded-full px-4 py-2 text-sm font-semibold border ${tab === key ? "bg-green text-white border-green" : "bg-card text-ink border-line hover:bg-chip"}`}>{label}</button>
        ))}
        <Link href="/library/profile" className="rounded-full px-4 py-2 text-sm font-semibold border border-line bg-card text-ink hover:bg-chip">Presenter profile</Link>
      </div>

      {error && <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {notice && <p className="mt-4 rounded-xl bg-green-50 px-4 py-3 text-sm text-green-800">{notice}</p>}

      {tab === "overview" && (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Total sermons", data.counts.total], ["Published", data.counts.published], ["Pending review", data.counts.pending],
            ["Drafts", data.counts.drafts], ["Changes requested", data.counts.changesRequested], ["Series", data.counts.series],
            ["Total views", data.counts.totalViews], ["Total plays", data.counts.totalPlays],
          ].map(([label, value]) => (
            <div key={String(label)} className="sv-card p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</p>
              <p className="mt-2 text-3xl font-bold text-ink">{value}</p>
            </div>
          ))}
        </div>
      )}

      {tab === "sermons" && (
        <div className="mt-8 sv-card overflow-hidden">
          <div className="border-b border-line px-5 py-4"><h2 className="font-semibold text-ink">My sermons</h2></div>
          <div className="divide-y divide-line">
            {data.sermons.length === 0 ? <p className="p-5 text-sm text-muted">No sermons yet. Use “Upload sermon” to create your first draft.</p> :
              data.sermons.map((s) => (
                <div key={s.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-ink">{s.title}</p>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_CLASS[s.status] || "bg-stone-100 text-stone-700"}`}>{STATUS_LABELS[s.status] || s.status}</span>
                    </div>
                    <p className="mt-1 text-xs text-muted">{s.sermonDate ? formatDate(s.sermonDate) : "No date"} · {s.viewCount} views · {s.playCount} plays</p>
                    {s.reviewNote && (s.status === "changes_requested" || s.status === "rejected") && (
                      <p className="mt-2 text-xs text-orange-800"><span className="font-semibold">Admin note:</span> {s.reviewNote}</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {s.status !== "published" && s.status !== "archived" && <Button size="sm" variant="outline" onClick={() => startEdit(s)}>Edit</Button>}
                    {s.status === "published" && <Link href={`/sermons`} className="text-sm font-semibold text-green hover:underline">View public</Link>}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {tab === "upload" && (
        <div className="mt-8 sv-card p-6">
          <h2 className="font-semibold text-ink">{editingId ? "Edit sermon" : "Upload a sermon"}</h2>
          <p className="mt-1 text-sm text-muted">Save as draft or submit for admin review. You cannot publish directly.</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5 sm:col-span-2"><span className="text-xs font-semibold text-muted">Title</span><Input value={form.title} onChange={(e) => set("title", e.target.value)} required /></label>
            <label className="block space-y-1.5 sm:col-span-2"><span className="text-xs font-semibold text-muted">Description</span><Textarea value={form.description} onChange={(e) => set("description", e.target.value)} /></label>
            <label className="block space-y-1.5"><span className="text-xs font-semibold text-muted">Sermon date</span><Input type="date" value={form.sermonDate} onChange={(e) => set("sermonDate", e.target.value)} /></label>
            <label className="block space-y-1.5"><span className="text-xs font-semibold text-muted">Language</span>
              <select value={form.language} onChange={(e) => set("language", e.target.value)} className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm">
                <option value="en">English</option><option value="sn">Shona</option><option value="nd">Ndebele</option>
              </select>
            </label>
            <label className="block space-y-1.5"><span className="text-xs font-semibold text-muted">Venue (optional)</span><Input value={form.venue} onChange={(e) => set("venue", e.target.value)} /></label>
            <label className="block space-y-1.5"><span className="text-xs font-semibold text-muted">Duration (seconds)</span><Input type="number" min={0} value={form.durationSeconds} onChange={(e) => set("durationSeconds", Number(e.target.value))} /></label>
            <div className="sm:col-span-2"><UploadField label="Audio file" kind="audio" accept="audio/*" value={form.audioAssetId} onChange={(v) => set("audioAssetId", v)} /></div>
            <div className="sm:col-span-2"><UploadField label="Cover image (optional)" kind="image" accept="image/*" value={form.coverAssetId} onChange={(v) => set("coverAssetId", v)} /></div>
            <label className="block space-y-1.5"><span className="text-xs font-semibold text-muted">Series (optional)</span>
              <select value={form.seriesId} onChange={(e) => set("seriesId", e.target.value)} className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm">
                <option value="">No series</option>
                {data.series.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
              </select>
            </label>
            <label className="block space-y-1.5"><span className="text-xs font-semibold text-muted">Episode number</span><Input type="number" min={1} value={form.episodeNumber} onChange={(e) => set("episodeNumber", e.target.value)} /></label>

            <div className="sm:col-span-2">
              <span className="text-xs font-semibold text-muted">Categories</span>
              <div className="mt-2 flex flex-wrap gap-2">
                {data.categories.map((c) => (
                  <label key={c.id} className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold ${form.categoryIds.includes(c.id) ? "bg-green text-white border-green" : "bg-surface border-line text-ink"}`}>
                    <input type="checkbox" className="sr-only" checked={form.categoryIds.includes(c.id)} onChange={() => toggleId("categoryIds", c.id)} />
                    {c.name}
                  </label>
                ))}
              </div>
            </div>

            <div className="sm:col-span-2">
              <span className="text-xs font-semibold text-muted">Bible references</span>
              <div className="mt-2 flex flex-wrap gap-2 max-h-36 overflow-auto">
                {data.bibleReferences.map((r) => (
                  <label key={r.id} className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold ${form.bibleReferenceIds.includes(r.id) ? "bg-gold/20 text-ink border-gold" : "bg-surface border-line text-ink"}`}>
                    <input type="checkbox" className="sr-only" checked={form.bibleReferenceIds.includes(r.id)} onChange={() => toggleId("bibleReferenceIds", r.id)} />
                    {r.label || `${r.book} ${r.chapter}:${r.verseStart}`}
                  </label>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-ink sm:col-span-2">
              <input type="checkbox" checked={form.allowDownload} onChange={(e) => set("allowDownload", e.target.checked)} />
              Allow listeners to download this sermon
            </label>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button type="button" disabled={saving} onClick={() => void saveSermon("draft")}>{saving ? "Saving..." : "Save draft"}</Button>
            <Button type="button" variant="outline" disabled={saving} onClick={() => void saveSermon("pending_review")}>Submit for review</Button>
            {editingId && <Button type="button" variant="ghost" onClick={resetForm}>Cancel edit</Button>}
          </div>
        </div>
      )}

      {tab === "series" && (
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <div className="sv-card p-6">
            <h2 className="font-semibold text-ink">Create a series</h2>
            <form onSubmit={createSeries} className="mt-4 space-y-3">
              <label className="block space-y-1.5"><span className="text-xs font-semibold text-muted">Title</span><Input value={seriesForm.title} onChange={(e) => setSeriesForm((f) => ({ ...f, title: e.target.value }))} required /></label>
              <label className="block space-y-1.5"><span className="text-xs font-semibold text-muted">Description</span><Textarea value={seriesForm.description} onChange={(e) => setSeriesForm((f) => ({ ...f, description: e.target.value }))} /></label>
              <Button type="submit" disabled={saving}>Create series</Button>
            </form>
          </div>
          <div className="sv-card p-6">
            <h2 className="font-semibold text-ink">My series</h2>
            <div className="mt-4 space-y-3">
              {data.series.length === 0 ? <p className="text-sm text-muted">No series yet.</p> : data.series.map((s) => (
                <div key={s.id} className="rounded-xl border border-line bg-surface p-4">
                  <p className="font-semibold text-ink">{s.title}</p>
                  {s.description && <p className="mt-1 text-sm text-muted">{s.description}</p>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "analytics" && (
        <div className="mt-8 sv-card overflow-hidden">
          <div className="border-b border-line px-5 py-4"><h2 className="font-semibold text-ink">Sermon analytics</h2><p className="text-xs text-muted mt-1">Listening statistics for your published sermons.</p></div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-surface text-left text-xs uppercase tracking-wider text-muted">
                <tr><th className="px-5 py-3">Sermon</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Views</th><th className="px-5 py-3">Plays</th><th className="px-5 py-3">Date</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.sermons.filter((s) => s.status === "published").length === 0 ? (
                  <tr><td className="px-5 py-4 text-muted" colSpan={5}>No published sermons yet.</td></tr>
                ) : data.sermons.filter((s) => s.status === "published").map((s) => (
                  <tr key={s.id}>
                    <td className="px-5 py-3 font-medium text-ink">{s.title}</td>
                    <td className="px-5 py-3"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_CLASS[s.status]}`}>{STATUS_LABELS[s.status]}</span></td>
                    <td className="px-5 py-3 text-muted">{s.viewCount}</td>
                    <td className="px-5 py-3 text-muted">{s.playCount}</td>
                    <td className="px-5 py-3 text-muted">{s.sermonDate ? formatDate(s.sermonDate) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
