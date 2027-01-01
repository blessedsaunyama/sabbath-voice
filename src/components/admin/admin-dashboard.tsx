"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  BookOpen,
  Building2,
  Check,
  FileAudio,
  Flag,
  FolderKanban,
  Loader2,
  Mic2,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SermonForm } from "./sermon-form";
import type {
  AuditRow,
  CommentRow,
  MediaRow,
  OverviewPayload,
  ReportRow,
  SeriesEpisodeRow,
  SermonRow,
  UserRow,
} from "./types";
import { adminRequest, uploadFile } from "@/lib/upload-client";
import { cn, formatBytes, formatDate } from "@/lib/utils";
import type { UserRole } from "@/db/schema";

type Tab =
  | "overview"
  | "sermons"
  | "series"
  | "presenters"
  | "churches"
  | "categories"
  | "users"
  | "moderation"
  | "media"
  | "audit";

const TABS: { key: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: "overview", label: "Overview", icon: Activity },
  { key: "sermons", label: "Sermons", icon: BookOpen },
  { key: "series", label: "Series", icon: FolderKanban },
  { key: "presenters", label: "Presenters", icon: Mic2 },
  { key: "churches", label: "Churches", icon: Building2 },
  { key: "categories", label: "Categories", icon: FolderKanban },
  { key: "users", label: "Users", icon: Users },
  { key: "moderation", label: "Moderation", icon: ShieldAlert },
  { key: "media", label: "Media", icon: FileAudio },
  { key: "audit", label: "Audit log", icon: Activity },
];

type ModerationPayload = { reports: ReportRow[]; comments: CommentRow[] };

const COUNTRY_CODES = [
  { code: "+263", country: "Zimbabwe" },
  { code: "+27", country: "South Africa" },
  { code: "+267", country: "Botswana" },
  { code: "+260", country: "Zambia" },
  { code: "+265", country: "Malawi" },
  { code: "+254", country: "Kenya" },
  { code: "+255", country: "Tanzania" },
  { code: "+256", country: "Uganda" },
  { code: "+234", country: "Nigeria" },
  { code: "+233", country: "Ghana" },
  { code: "+44", country: "UK" },
  { code: "+1", country: "US/CA" },
  { code: "+61", country: "Australia" },
  { code: "+91", country: "India" },
];

function formatPhone(code: string | null | undefined, phone: string | null | undefined) {
  return phone ? `${code || "+263"}${phone}` : null;
}

function PhoneField({ label, codeName, phoneName }: { label: string; codeName: string; phoneName: string }) {
  return (
    <div className="space-y-1.5">
      <span className="text-xs font-semibold text-muted">{label} (optional)</span>
      <div className="flex gap-2">
        <select
          name={codeName}
          defaultValue="+263"
          aria-label={`${label} country code`}
          className="h-10 w-36 shrink-0 rounded-xl border border-line bg-card px-2 text-sm text-ink"
        >
          {COUNTRY_CODES.map((c) => (
            <option key={c.code} value={c.code}>{c.code} {c.country}</option>
          ))}
        </select>
        <Input
          name={phoneName}
          type="tel"
          inputMode="numeric"
          pattern="[0-9]{6,15}"
          maxLength={15}
          title="Numbers only (6–15 digits), without the country code"
          placeholder="e.g. 771234567"
          onInput={(e) => {
            const el = e.currentTarget;
            el.value = el.value.replace(/\D/g, "").slice(0, 15);
          }}
        />
      </div>
    </div>
  );
}

export function AdminDashboard({ role, name }: { role: UserRole; name: string }) {
  const [tab, setTab] = React.useState<Tab>("overview");
  const [data, setData] = React.useState<OverviewPayload | null>(null);
  const [seriesEpisodes, setSeriesEpisodes] = React.useState<SeriesEpisodeRow[]>([]);
  const [bibleReferences, setBibleReferences] = React.useState<{ id: string; label: string }[]>([]);
  const [moderation, setModeration] = React.useState<ModerationPayload | null>(null);
  const [auditRows, setAuditRows] = React.useState<AuditRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [editorOpen, setEditorOpen] = React.useState(false);
  const [editingSermonId, setEditingSermonId] = React.useState<string | null>(null);
  const [formKind, setFormKind] = React.useState<"presenter" | "church" | "series" | "category" | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [selectedSeriesId, setSelectedSeriesId] = React.useState<string>("");
  const [sermonSearchInput, setSermonSearchInput] = React.useState("");
  const [sermonSearch, setSermonSearch] = React.useState("");
  const [sermonSearchVersion, setSermonSearchVersion] = React.useState(0);
  const [sermonSearchResults, setSermonSearchResults] = React.useState<SermonRow[] | null>(null);
  const [sermonSearchLoading, setSermonSearchLoading] = React.useState(false);
  const [sermonSearchError, setSermonSearchError] = React.useState<string | null>(null);

  const canAdmin = role === "super_admin" || role === "admin";
  const isSuperAdmin = role === "super_admin";
  const canModerate = canAdmin;
  const canPublish = canAdmin;

  const refresh = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [overview, refs] = await Promise.all([
        adminRequest<OverviewPayload>("/api/admin/overview", "GET"),
        adminRequest<{ id: string; book: string; chapter: number; verseStart: number; verseEnd: number | null }[]>(
          "/api/admin/bible-references",
          "GET",
        ),
      ]);
      setData(overview);
      setBibleReferences(
        refs.map((r) => ({
          id: r.id,
          label: `${r.book} ${r.chapter}:${r.verseStart}${r.verseEnd && r.verseEnd !== r.verseStart ? `-${r.verseEnd}` : ""}`,
        })),
      );
      setAuditRows(overview.recentAudit);
      if (isSuperAdmin) {
        adminRequest<AuditRow[]>("/api/admin/audit-logs", "GET").then(setAuditRows).catch(() => {});
      }
      if (canModerate) {
        adminRequest<ModerationPayload>("/api/admin/reports", "GET").then(setModeration).catch(() => {});
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load dashboard");
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, canModerate]);

  React.useEffect(() => {
    refresh();
  }, [refresh]);

  React.useEffect(() => {
    if (!selectedSeriesId) return;
    adminRequest<{ episodes: SeriesEpisodeRow[] }>(`/api/admin/series/${selectedSeriesId}`, "GET")
      .then((d) => setSeriesEpisodes(d.episodes || []))
      .catch(() => setSeriesEpisodes([]));
  }, [selectedSeriesId]);

  React.useEffect(() => {
    if (!sermonSearch) return;
    let active = true;
    const timer = window.setTimeout(() => {
      setSermonSearchLoading(true);
      setSermonSearchError(null);
      adminRequest<SermonRow[]>(`/api/admin/sermons?search=${encodeURIComponent(sermonSearch)}`, "GET")
        .then((rows) => { if (active) setSermonSearchResults(rows); })
        .catch((e: unknown) => { if (active) setSermonSearchError(e instanceof Error ? e.message : "Search failed"); })
        .finally(() => { if (active) setSermonSearchLoading(false); });
    }, 200);
    return () => { active = false; window.clearTimeout(timer); };
  }, [sermonSearch, sermonSearchVersion]);

  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(success);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  async function remove(resource: string, id: string, label: string) {
    if (!window.confirm(`Delete "${label}"? This action cannot be undone.`)) return;
    await run(() => adminRequest(`/api/admin/${resource}/${id}`, "DELETE"), `${label} removed.`);
  }

  async function reorderEpisode(index: number, direction: -1 | 1) {
    const next = [...seriesEpisodes];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    await run(
      () =>
        adminRequest(`/api/admin/series/${selectedSeriesId}`, "PATCH", {
          episodeOrder: next.map((e) => e.sermonId),
        }),
      "Episode order updated.",
    );
    setSeriesEpisodes(next.map((e, i) => ({ ...e, episodeNumber: i + 1 })));
  }

  async function uploadMedia(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const asset = await uploadFile(file);
      setNotice(`Uploaded ${asset.fileName} (${formatBytes(asset.sizeBytes)})`);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  const lists = data?.lists;
  const counts = data?.counts;
  const visibleSermons = sermonSearch ? sermonSearchResults ?? [] : lists?.sermonRows ?? [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">Ministry console</p>
          <h1 className="sv-serif mt-1 text-3xl font-bold text-ink">Admin dashboard</h1>
          <p className="mt-1 text-sm text-muted">Signed in as {name} · {role.replace("_", " ")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={refresh} disabled={loading}>
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} /> Refresh
          </Button>
          {canPublish && (
            <Button size="sm" onClick={() => { setEditingSermonId(null); setEditorOpen(true); setTab("sermons"); }}>
              <Plus className="h-4 w-4" /> New sermon
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="mt-5 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} aria-label="Dismiss error"><X className="h-4 w-4" /></button>
        </div>
      )}
      {notice && (
        <div role="status" className="mt-5 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss notice"><X className="h-4 w-4" /></button>
        </div>
      )}

      <div className="sv-scroll-x -mx-4 mt-6 flex gap-1 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0">
        {TABS.filter(({ key }) => isSuperAdmin || (key !== "users" && key !== "audit")).map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cn(
              "flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-2.5 text-sm font-semibold transition-colors",
              tab === key ? "border-gold text-ink" : "border-transparent text-muted hover:text-ink",
            )}
          >
            <Icon className="h-4 w-4" /> {label}
            {key === "moderation" && counts?.openReports ? (
              <span className="rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] text-white">{counts.openReports}</span>
            ) : null}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <div className="flex items-center justify-center py-20 text-muted"><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading dashboard…</div>
      ) : (
        <div className="mt-6">
          {tab === "overview" && counts && (
            <div className="space-y-6">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard label="Published sermons" value={counts.published} hint={`${counts.drafts} drafts · ${counts.pendingReview} pending`} />
                <StatCard label="Presenters" value={counts.presenters} hint={`${counts.churches} churches`} />
                <StatCard label="Listening activity" value={counts.playEvents} hint={`${counts.likes} likes · ${counts.bookmarks} bookmarks`} />
                <StatCard label="Open reports" value={counts.openReports} hint={`${counts.mediaAssets} media assets`} alert={counts.openReports > 0} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard label="Series" value={counts.series} />
                <StatCard label="Bible references" value={counts.bibleReferences} />
                <StatCard label="Users" value={counts.users} />
                <StatCard label="Progress records" value={counts.listeningProgress} />
              </div>
              <div className="rounded-2xl border border-line bg-card p-5">
                <h2 className="sv-serif text-lg font-bold text-ink">Recent audit activity</h2>
                <div className="mt-3 divide-y divide-line">
                  {auditRows.slice(0, 10).map((row) => (
                    <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                      <span className="font-mono text-xs font-semibold text-green">{row.action}</span>
                      <span className="text-muted">{row.entityType} · {row.entityId?.slice(0, 8) ?? "—"}</span>
                      <span className="text-xs text-muted">{formatDate(row.createdAt)}</span>
                    </div>
                  ))}
                  {!auditRows.length && <p className="py-3 text-sm text-muted">No audit events yet.</p>}
                </div>
              </div>
            </div>
          )}

          {tab === "sermons" && lists && (
            <div className="space-y-4">
              {editorOpen && (
                <SermonForm
                  lists={lists}
                  bibleReferences={bibleReferences}
                  initial={editingSermonId ? lists.sermonRows.find((s) => s.id === editingSermonId) ?? null : null}
                  onSaved={refresh}
                  onCancel={() => { setEditorOpen(false); setEditingSermonId(null); }}
                />
              )}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="sv-serif text-xl font-bold text-ink">Sermons ({sermonSearch ? sermonSearchResults?.length ?? "…" : lists.sermonRows.length})</h2>
                <div className="flex flex-wrap gap-2">
                  <form
                    className="flex min-w-0 flex-1 gap-2 sm:flex-initial"
                    role="search"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const query = sermonSearchInput.trim();
                      setSermonSearchResults(null);
                      setSermonSearchError(null);
                      setSermonSearch(query);
                      setSermonSearchVersion((version) => version + 1);
                    }}
                  >
                    <Input
                      value={sermonSearchInput}
                      onChange={(e) => setSermonSearchInput(e.target.value)}
                      placeholder="Title, pastor or date"
                      aria-label="Search sermons by title, pastor or date"
                      className="min-w-0 sm:w-64"
                    />
                    <Button type="submit" variant="outline" size="sm" aria-label="Search sermons" disabled={sermonSearchLoading}>
                      {sermonSearchLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                      <span className="sr-only">Search</span>
                    </Button>
                    {sermonSearch && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => { setSermonSearchInput(""); setSermonSearch(""); setSermonSearchResults(null); setSermonSearchError(null); }}
                      >
                        Clear
                      </Button>
                    )}
                  </form>
                  {canPublish && !editorOpen && (
                    <Button size="sm" onClick={() => { setEditingSermonId(null); setEditorOpen(true); }}>
                      <Plus className="h-4 w-4" /> New sermon
                    </Button>
                  )}
                </div>
              </div>
              {sermonSearchError && <p role="alert" className="text-sm text-red-700">{sermonSearchError}</p>}
              {sermonSearch && <p className="text-xs text-muted">Searches sermon titles, pastor names and sermon dates.</p>}
              <div className="overflow-x-auto rounded-2xl border border-line bg-card">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="border-b border-line bg-chip/60 text-xs uppercase tracking-wider text-muted">
                    <tr><th className="p-3">Title</th><th className="p-3">Status</th><th className="p-3">Language</th><th className="p-3">Plays / Views</th><th className="p-3">Date</th><th className="p-3 text-right">Actions</th></tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {visibleSermons.map((s) => (
                      <tr key={s.id} className="hover:bg-chip/30">
                        <td className="max-w-[320px] p-3">
                          <Link href={`/sermons/${s.slug}`} className="font-semibold text-ink hover:text-green">{s.title}</Link>
                          <p className="truncate text-xs text-muted">{lists.presenterRows.find((p) => p.id === s.presenterId)?.name || "No presenter"}</p>
                        </td>
                        <td className="p-3">
                          <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", statusClass(s.status))}>{s.status.replace("_", " ")}</span>
                        </td>
                        <td className="p-3 uppercase text-muted">{s.language}</td>
                        <td className="p-3 text-muted">{s.playCount} / {s.viewCount}</td>
                        <td className="p-3 text-xs text-muted">{s.sermonDate || formatDate(s.createdAt)}</td>
                        <td className="p-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            {canPublish && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => { setEditingSermonId(s.id); setEditorOpen(true); }}
                              >
                                Edit
                              </Button>
                            )}
                            {canPublish && s.status !== "published" && (
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={busy}
                                onClick={() => run(() => adminRequest(`/api/admin/sermons/${s.id}`, "PATCH", { status: "published" }), "Sermon published.")}
                              >
                                <Check className="h-4 w-4 text-green" />
                              </Button>
                            )}
                            {canPublish && (
                              <Button variant="ghost" size="icon" disabled={busy} aria-label={`Delete ${s.title}`} onClick={() => remove("sermons", s.id, s.title)}>
                                <Trash2 className="h-4 w-4 text-red-600" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {!visibleSermons.length && <tr><td colSpan={6} className="p-6 text-center text-muted">{sermonSearchLoading ? "Searching sermons…" : sermonSearch ? "No sermons matched that search." : "No sermons yet."}</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === "series" && lists && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="sv-serif text-xl font-bold text-ink">Series & episode order</h2>
                {canPublish && <Button size="sm" onClick={() => setFormKind("series")}><Plus className="h-4 w-4" /> New series</Button>}
              </div>
              {formKind === "series" && (
                <EntityForm kind="series" lists={lists} onCancel={() => setFormKind(null)} onSaved={async () => { setFormKind(null); await refresh(); }} />
              )}
              <div className="grid gap-3 lg:grid-cols-2">
                {lists.seriesRows.map((s) => (
                  <div key={s.id} className="rounded-2xl border border-line bg-card p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="sv-serif font-bold text-ink">{s.title}</h3>
                        <p className="mt-1 line-clamp-2 text-sm text-muted">{s.description || "No description"}</p>
                      </div>
                      {canPublish && (
                        <Button variant="ghost" size="icon" aria-label={`Delete ${s.title}`} onClick={() => remove("series", s.id, s.title)}>
                          <Trash2 className="h-4 w-4 text-red-600" />
                        </Button>
                      )}
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                      <select
                        className="h-9 flex-1 rounded-xl border border-line bg-card px-3 text-sm text-ink"
                        value={selectedSeriesId === s.id ? s.id : ""}
                        onChange={(e) => setSelectedSeriesId(e.target.value)}
                      >
                        <option value="">Manage episode order…</option>
                        {lists.seriesRows.map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}
                      </select>
                    </div>
                    {selectedSeriesId === s.id && (
                      <div className="mt-3 space-y-1.5 rounded-xl bg-chip/50 p-2">
                        {seriesEpisodes.length ? seriesEpisodes.map((ep, i) => (
                          <div key={ep.sermonId} className="flex items-center justify-between gap-2 rounded-lg bg-card px-3 py-2 text-sm">
                            <span className="truncate"><span className="mr-2 font-bold text-gold">{ep.episodeNumber}.</span>{lists.sermonRows.find((x) => x.id === ep.sermonId)?.title || ep.sermonId.slice(0, 8)}</span>
                            {canPublish && (
                              <div className="flex gap-1">
                                <Button variant="ghost" size="icon" disabled={busy} aria-label="Move episode up" onClick={() => reorderEpisode(i, -1)}><ArrowUp className="h-3.5 w-3.5" /></Button>
                                <Button variant="ghost" size="icon" disabled={busy} aria-label="Move episode down" onClick={() => reorderEpisode(i, 1)}><ArrowDown className="h-3.5 w-3.5" /></Button>
                              </div>
                            )}
                          </div>
                        )) : <p className="px-2 py-2 text-xs text-muted">No episodes linked yet. Set a series in the sermon editor.</p>}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "presenters" && lists && (
            <SimpleList
              title="Presenters"
              items={lists.presenterRows.map((p) => ({
                id: p.id,
                name: p.name,
                sub: [
                p.title || "Presenter",
                p.district,
                p.churchName,
                formatPhone(p.primaryPhoneCode, p.primaryPhone),
                formatPhone(p.secondaryPhoneCode, p.secondaryPhone),
                p.email,
              ].filter(Boolean).join(" · ") || "No contact or assignment details",
              }))}
              canCreate={canPublish}
              creating={formKind === "presenter"}
              onCreate={() => setFormKind("presenter")}
              form={formKind === "presenter" ? <EntityForm kind="presenter" lists={lists} onCancel={() => setFormKind(null)} onSaved={async () => { setFormKind(null); await refresh(); }} /> : null}
              onDelete={(item) => remove("presenters", item.id, item.name)}
              busy={busy}
            />
          )}

          {tab === "churches" && lists && (
            <SimpleList
              title="Churches"
              items={lists.churchRows.map((c) => ({ id: c.id, name: c.name, sub: `${c.city || c.location || "Zimbabwe"} · ${c.denomination}` }))}
              canCreate={canAdmin}
              canDelete={isSuperAdmin}
              creating={formKind === "church"}
              onCreate={() => setFormKind("church")}
              form={formKind === "church" ? <EntityForm kind="church" lists={lists} onCancel={() => setFormKind(null)} onSaved={async () => { setFormKind(null); await refresh(); }} /> : null}
              onDelete={(item) => remove("churches", item.id, item.name)}
              busy={busy}
            />
          )}

          {tab === "categories" && lists && (
            <SimpleList
              title="Categories"
              items={lists.categoryRows.map((c) => ({ id: c.id, name: c.name, sub: c.description || `Order ${c.sortOrder}` }))}
              canCreate={canModerate}
              creating={formKind === "category"}
              onCreate={() => setFormKind("category")}
              form={formKind === "category" ? <EntityForm kind="category" lists={lists} onCancel={() => setFormKind(null)} onSaved={async () => { setFormKind(null); await refresh(); }} /> : null}
              onDelete={(item) => remove("categories", item.id, item.name)}
              busy={busy}
            />
          )}

          {tab === "users" && lists && (
            <div className="space-y-4">
              <h2 className="sv-serif text-xl font-bold text-ink">Users ({lists.userRows.length})</h2>
              <p className="text-sm text-muted">Admins can grant or revoke Presenter access. Only super administrators can change roles, suspend or delete users.</p>
              <div className="overflow-x-auto rounded-2xl border border-line bg-card">
                <table className="w-full min-w-[900px] text-left text-sm">
                  <thead className="border-b border-line bg-chip/60 text-xs uppercase tracking-wider text-muted">
                    <tr><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Role</th><th className="p-3">Presenter</th><th className="p-3">Status</th><th className="p-3 text-right">Actions</th></tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {lists.userRows.map((u: UserRow & { isPresenter?: boolean }) => (
                      <tr key={u.id}>
                        <td className="p-3 font-semibold text-ink">{u.name}</td>
                        <td className="p-3 text-muted">{u.email}</td>
                        <td className="p-3">
                          {isSuperAdmin ? (
                            <select
                              className="h-8 rounded-lg border border-line bg-card px-2 text-xs text-ink"
                              value={u.role}
                              disabled={busy}
                              onChange={(e) =>
                                run(
                                  () => adminRequest(`/api/admin/users/${u.id}`, "PATCH", { role: e.target.value }),
                                  `Updated ${u.name}'s role.`,
                                )
                              }
                            >
                              {["user", "admin", "super_admin"].map((r) => (
                                <option key={r} value={r}>{r === "super_admin" ? "Super administrator" : r === "admin" ? "Administrator" : "User"}</option>
                              ))}
                            </select>
                          ) : (
                            <span className="capitalize text-ink">{String(u.role).replace("_", " ")}</span>
                          )}
                        </td>
                        <td className="p-3">
                          <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", u.isPresenter ? "bg-emerald-100 text-emerald-700" : "bg-stone-100 text-stone-600")}>
                            {u.isPresenter ? "Presenter" : "No"}
                          </span>
                        </td>
                        <td className="p-3">
                          <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", u.isSuspended ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700")}>
                            {u.isSuspended ? "Suspended" : "Active"}
                          </span>
                        </td>
                        <td className="p-3 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={busy}
                              onClick={() => run(async () => {
                                const res = await fetch("/api/admin/presenter-access", {
                                  method: u.isPresenter ? "DELETE" : "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ userId: u.id, createPresenter: true }),
                                });
                                const data = await res.json().catch(() => ({}));
                                if (!res.ok) throw new Error(data.error || "Failed to update presenter access");
                              }, u.isPresenter ? `Revoked presenter access for ${u.name}.` : `Granted presenter access to ${u.name}.`)}
                            >
                              {u.isPresenter ? "Revoke presenter" : "Grant presenter"}
                            </Button>
                            {isSuperAdmin && (
                              <>
                                <Button variant="ghost" size="sm" disabled={busy} onClick={() => run(() => adminRequest(`/api/admin/users/${u.id}`, "PATCH", { isSuspended: !u.isSuspended }), `Updated ${u.name}'s status.`)}>
                                  {u.isSuspended ? "Unsuspend" : "Suspend"}
                                </Button>
                                <Button variant="ghost" size="icon" disabled={busy} aria-label={`Delete ${u.name}`} onClick={() => remove("users", u.id, u.name)}>
                                  <Trash2 className="h-4 w-4 text-red-600" />
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === "moderation" && (
            <div className="space-y-6">
              {!canModerate ? (
                <p className="text-sm text-muted">Moderator access required.</p>
              ) : (
                <>
                  <div>
                    <h2 className="sv-serif text-xl font-bold text-ink">Reports ({moderation?.reports.length ?? 0})</h2>
                    <div className="mt-3 space-y-2">
                      {(moderation?.reports ?? []).map((r: ReportRow) => (
                        <div key={r.id} className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-line bg-card p-4">
                          <div className="min-w-0 flex-1">
                            <p className="flex items-center gap-2 text-sm font-semibold text-ink"><Flag className="h-4 w-4 text-gold" /> {r.reason}</p>
                            <p className="mt-1 text-xs text-muted">{r.targetType} · {r.targetId.slice(0, 8)} · {formatDate(r.createdAt)}</p>
                            {r.details && <p className="mt-1 text-sm text-muted">{r.details}</p>}
                            <span className={cn("mt-2 inline-block rounded-full px-2 py-0.5 text-xs font-semibold", statusClass(r.status))}>{r.status}</span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {(["reviewing", "resolved", "dismissed"] as const).map((s) => (
                              <Button key={s} size="sm" variant="outline" disabled={busy} onClick={() => run(() => adminRequest(`/api/admin/reports/${r.id}`, "PATCH", { status: s, resolution: `Marked ${s} in dashboard` }), `Report ${s}.`)}>
                                {s}
                              </Button>
                            ))}
                            <Button size="icon" variant="ghost" disabled={busy} aria-label="Delete report" onClick={() => remove("reports", r.id, r.reason)}><Trash2 className="h-4 w-4 text-red-600" /></Button>
                          </div>
                        </div>
                      ))}
                      {!moderation?.reports.length && <p className="text-sm text-muted">No reports.</p>}
                    </div>
                  </div>
                  <div>
                    <h2 className="sv-serif text-xl font-bold text-ink">Comments ({moderation?.comments.length ?? 0})</h2>
                    <div className="mt-3 space-y-2">
                      {(moderation?.comments ?? []).map((c: CommentRow) => (
                        <div key={c.id} className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-line bg-card p-4">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm text-ink">{c.body}</p>
                            <p className="mt-1 text-xs text-muted">{formatDate(c.createdAt)} · <span className={cn("font-semibold", statusClass(c.status))}>{c.status}</span></p>
                          </div>
                          <div className="flex gap-1.5">
                            {(["approved", "rejected", "removed"] as const).map((s) => (
                              <Button key={s} size="sm" variant="outline" disabled={busy} onClick={() => run(() => adminRequest(`/api/admin/comments/${c.id}`, "PATCH", { status: s }), `Comment ${s}.`)}>{s}</Button>
                            ))}
                          </div>
                        </div>
                      ))}
                      {!moderation?.comments.length && <p className="text-sm text-muted">No comments.</p>}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {tab === "media" && lists && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="sv-serif text-xl font-bold text-ink">Media assets ({lists.mediaRows.length})</h2>
                {canPublish && (
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-green px-4 py-2 text-sm font-semibold text-white hover:bg-green-hover">
                    {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                    {uploading ? "Uploading…" : "Upload media"}
                    <input type="file" className="sr-only" accept="audio/*,image/*,video/mp4" onChange={(e) => uploadMedia(e.target.files?.[0])} />
                  </label>
                )}
              </div>
              <div className="overflow-x-auto rounded-2xl border border-line bg-card">
                <table className="w-full min-w-[700px] text-left text-sm">
                  <thead className="border-b border-line bg-chip/60 text-xs uppercase tracking-wider text-muted">
                    <tr><th className="p-3">File</th><th className="p-3">Kind</th><th className="p-3">Size</th><th className="p-3">Provider</th><th className="p-3">Status</th><th className="p-3 text-right">Actions</th></tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {lists.mediaRows.map((m: MediaRow) => (
                      <tr key={m.id}>
                        <td className="max-w-[280px] truncate p-3 font-medium text-ink">{m.fileName}</td>
                        <td className="p-3 uppercase text-muted">{m.kind}</td>
                        <td className="p-3 text-muted">{formatBytes(m.sizeBytes)}</td>
                        <td className="p-3 text-muted">{m.storageProvider}</td>
                        <td className="p-3"><span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", statusClass(m.status))}>{m.status}</span></td>
                        <td className="p-3 text-right">
                          {canPublish && <Button variant="ghost" size="icon" disabled={busy} aria-label={`Delete ${m.fileName}`} onClick={() => remove("media", m.id, m.fileName)}><Trash2 className="h-4 w-4 text-red-600" /></Button>}
                        </td>
                      </tr>
                    ))}
                    {!lists.mediaRows.length && <tr><td colSpan={6} className="p-6 text-center text-muted">No media uploaded yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === "audit" && (
            <div className="space-y-4">
              <h2 className="sv-serif text-xl font-bold text-ink">Audit log</h2>
              {!isSuperAdmin ? (
                <p className="text-sm text-muted">Super administrator access required.</p>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-line bg-card">
                  <table className="w-full min-w-[680px] text-left text-sm">
                    <thead className="border-b border-line bg-chip/60 text-xs uppercase tracking-wider text-muted">
                      <tr><th className="p-3">Action</th><th className="p-3">Entity</th><th className="p-3">Actor</th><th className="p-3">When</th></tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {auditRows.map((row) => (
                        <tr key={row.id}>
                          <td className="p-3 font-mono text-xs font-semibold text-green">{row.action}</td>
                          <td className="p-3 text-muted">{row.entityType} · {row.entityId?.slice(0, 8) ?? "—"}</td>
                          <td className="p-3 text-muted">{row.actorId?.slice(0, 8) ?? "system"}</td>
                          <td className="p-3 text-xs text-muted">{formatDate(row.createdAt)}</td>
                        </tr>
                      ))}
                      {!auditRows.length && <tr><td colSpan={4} className="p-6 text-center text-muted">No audit entries.</td></tr>}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, hint, alert }: { label: string; value: number; hint?: string; alert?: boolean }) {
  return (
    <div className={cn("rounded-2xl border bg-card p-5", alert ? "border-amber/60" : "border-line")}>
      <p className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</p>
      <p className={cn("sv-serif mt-2 text-3xl font-bold", alert ? "text-gold" : "text-ink")}>{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

function statusClass(status: string) {
  if (["published", "approved", "resolved"].includes(status)) return "bg-emerald-100 text-emerald-800";
  if (["pending_review", "pending", "reviewing", "draft"].includes(status)) return "bg-amber-100 text-amber-800";
  if (["rejected", "removed", "dismissed", "archived", "deleted"].includes(status)) return "bg-red-100 text-red-800";
  return "bg-chip text-ink";
}

function SimpleList({
  title,
  items,
  canCreate,
  creating,
  onCreate,
  form,
  onDelete,
  canDelete,
  busy,
}: {
  title: string;
  items: { id: string; name: string; sub: string }[];
  canCreate: boolean;
  creating: boolean;
  onCreate: () => void;
  form: React.ReactNode;
  onDelete: (item: { id: string; name: string }) => void;
  canDelete?: boolean;
  busy: boolean;
}) {
  const showDelete = canDelete ?? canCreate;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="sv-serif text-xl font-bold text-ink">{title} ({items.length})</h2>
        {canCreate && !creating && <Button size="sm" onClick={onCreate}><Plus className="h-4 w-4" /> Add {title.toLowerCase().replace(/s$/, "")}</Button>}
      </div>
      {form}
      <div className="divide-y divide-line rounded-2xl border border-line bg-card">
        {items.map((item) => (
          <div key={item.id} className="flex items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="truncate font-semibold text-ink">{item.name}</p>
              <p className="truncate text-xs text-muted">{item.sub}</p>
            </div>
            {showDelete && (
              <Button variant="ghost" size="icon" disabled={busy} aria-label={`Delete ${item.name}`} onClick={() => onDelete(item)}>
                <Trash2 className="h-4 w-4 text-red-600" />
              </Button>
            )}
          </div>
        ))}
        {!items.length && <p className="p-6 text-center text-sm text-muted">None yet.</p>}
      </div>
    </div>
  );
}

function EntityForm({
  kind,
  lists,
  onSaved,
  onCancel,
}: {
  kind: "presenter" | "church" | "series" | "category";
  lists: NonNullable<OverviewPayload["lists"]>;
  onSaved: () => Promise<void> | void;
  onCancel: () => void;
}) {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const fd = new FormData(e.currentTarget);
    const get = (k: string) => String(fd.get(k) ?? "").trim();
    let payload: Record<string, unknown>;
    if (kind === "presenter") {
      payload = {
        name: get("name"),
        title: get("title"),
        primaryPhoneCode: get("primaryPhoneCode") || "+263",
        primaryPhone: get("primaryPhone") || null,
        secondaryPhoneCode: get("secondaryPhoneCode") || "+263",
        secondaryPhone: get("secondaryPhone") || null,
        email: get("email") || null,
        district: get("district") || null,
        churchName: get("churchName") || null,
        biography: get("biography"),
        churchId: get("churchId") || null,
      };
    } else if (kind === "church") {
      payload = { name: get("name"), description: get("description"), location: get("location"), city: get("city"), country: get("country"), denomination: get("denomination"), website: get("website") || null };
    } else if (kind === "series") {
      payload = { title: get("title"), description: get("description"), churchId: get("churchId") || null };
    } else {
      payload = { name: get("name"), description: get("description"), sortOrder: Number(get("sortOrder")) || 0 };
    }
    const resource = kind === "presenter" ? "presenters" : kind === "church" ? "churches" : kind === "category" ? "categories" : kind;
    try {
      await adminRequest(`/api/admin/${resource}`, "POST", payload);
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
    } finally {
      setBusy(false);
    }
  }

  const labels: Record<typeof kind, string> = {
    presenter: "New presenter",
    church: "New church",
    series: "New series",
    category: "New category",
  };

  return (
    <form onSubmit={submit} className="rounded-2xl border border-line bg-card p-5">
      <div className="flex items-center justify-between">
        <h3 className="sv-serif text-lg font-bold text-ink">{labels[kind]}</h3>
        <Button type="button" variant="ghost" size="icon" onClick={onCancel} aria-label="Close form"><X className="h-4 w-4" /></Button>
      </div>
      {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="space-y-1.5">
          <span className="text-xs font-semibold text-muted">{kind === "series" ? "Series title" : "Name"} *</span>
          <Input name="name" required minLength={2} maxLength={180} placeholder={kind === "series" ? "e.g. The Book of Daniel" : "e.g. Pastor Tapiwa Moyo"} />
        </label>
        {kind === "presenter" && (
          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-muted">Role / position</span>
            <select name="title" defaultValue="Pastor" className="h-10 w-full rounded-xl border border-line bg-card px-3 text-sm text-ink">
              <option value="Pastor">Pastor</option>
              <option value="Elder">Elder</option>
              <option value="Deacon">Deacon</option>
              <option value="Church member">Church member</option>
              <option value="Evangelist">Evangelist</option>
              <option value="Bible teacher">Bible teacher</option>
              <option value="Other">Other</option>
            </select>
          </label>
        )}
        {kind === "presenter" && (
          <>
            <PhoneField label="Primary phone" codeName="primaryPhoneCode" phoneName="primaryPhone" />
            <PhoneField label="Secondary phone" codeName="secondaryPhoneCode" phoneName="secondaryPhone" />
            <label className="space-y-1.5 sm:col-span-2">
              <span className="text-xs font-semibold text-muted">Email (optional)</span>
              <Input name="email" type="email" maxLength={180} placeholder="name@example.com" />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs font-semibold text-muted">District (optional)</span>
              <Input name="district" maxLength={120} placeholder="e.g. Harare Central" />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs font-semibold text-muted">Church / congregation (optional)</span>
              <Input name="churchName" maxLength={160} placeholder="Leave blank if none" />
            </label>
          </>
        )}
        {kind === "church" && (
          <>
            <label className="space-y-1.5"><span className="text-xs font-semibold text-muted">City</span><Input name="city" placeholder="Harare" /></label>
            <label className="space-y-1.5"><span className="text-xs font-semibold text-muted">Location</span><Input name="location" placeholder="e.g. Borrowdale" /></label>
            <label className="space-y-1.5"><span className="text-xs font-semibold text-muted">Country</span><Input name="country" defaultValue="Zimbabwe" /></label>
            <label className="space-y-1.5"><span className="text-xs font-semibold text-muted">Denomination</span><Input name="denomination" defaultValue="Seventh-day Adventist" /></label>
            <label className="space-y-1.5 sm:col-span-2"><span className="text-xs font-semibold text-muted">Website</span><Input name="website" type="url" placeholder="https://" /></label>
          </>
        )}
        {kind === "series" && (
          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-muted">Church</span>
            <select name="churchId" className="h-10 w-full rounded-xl border border-line bg-card px-3 text-sm text-ink">
              <option value="">No church</option>
              {lists.churchRows.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
        )}
        {kind === "category" && (
          <label className="space-y-1.5"><span className="text-xs font-semibold text-muted">Sort order</span><Input name="sortOrder" type="number" min={0} defaultValue={0} /></label>
        )}
        {kind !== "presenter" && (
          <label className="space-y-1.5 sm:col-span-2">
            <span className="text-xs font-semibold text-muted">Description</span>
            <Textarea name="description" rows={3} />
          </label>
        )}
        {kind === "presenter" && (
          <label className="space-y-1.5 sm:col-span-2">
            <span className="text-xs font-semibold text-muted">Biography (optional)</span>
            <Textarea name="biography" rows={3} />
          </label>
        )}
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} Save</Button>
      </div>
    </form>
  );
}
