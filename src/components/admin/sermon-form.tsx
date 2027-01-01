"use client";

import * as React from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, ArrowRight, Check, Loader2, Upload } from "lucide-react";
import type { AdminLists, SermonRow } from "./types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { adminRequest, uploadFile } from "@/lib/upload-client";
import { formatBytes, LANGUAGES } from "@/lib/utils";

const formSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(200),
  description: z.string().trim().max(5000),
  presenterId: z.string(),
  churchId: z.string(),
  venue: z.string().max(200),
  sermonDate: z.string(),
  language: z.string().min(2).max(12),
  durationSeconds: z.coerce.number().int().min(0).max(86400),
  audioAssetId: z.string(),
  coverAssetId: z.string(),
  allowDownload: z.boolean(),
  distributionLicense: z.enum(["all_rights_reserved", "cc_by", "cc_by_nc", "cc_by_sa", "public_domain"]),
  seriesId: z.string(),
  episodeNumber: z.coerce.number().int().min(0).max(999),
  status: z.enum(["draft", "pending_review", "changes_requested", "published", "rejected", "archived"]),
  reviewNote: z.string().max(2000),
  categoryIds: z.array(z.string()),
  bibleReferenceIds: z.array(z.string()),
});

type FormValues = z.infer<typeof formSchema>;

const STEPS = ["Message details", "Media & rights", "Taxonomy & publish"] as const;

export function SermonForm({
  lists,
  bibleReferences,
  initial,
  onSaved,
  onCancel,
}: {
  lists: AdminLists;
  bibleReferences: { id: string; label: string }[];
  initial?: SermonRow | null;
  onSaved: () => Promise<void> | void;
  onCancel: () => void;
}) {
  const [step, setStep] = React.useState(0);
  const [busy, setBusy] = React.useState(false);
  const [uploading, setUploading] = React.useState<"audio" | "cover" | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [seriesEpisode, setSeriesEpisode] = React.useState<{ seriesId: string; episodeNumber: number } | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema) as unknown as Resolver<FormValues>,
    defaultValues: {
      title: initial?.title ?? "",
      description: initial?.description ?? "",
      presenterId: initial?.presenterId ?? "",
      churchId: initial?.churchId ?? "",
      venue: initial?.venue ?? "",
      sermonDate: initial?.sermonDate ?? "",
      language: initial?.language ?? "en",
      durationSeconds: initial?.durationSeconds ?? 0,
      audioAssetId: initial?.audioAssetId ?? "",
      coverAssetId: initial?.coverAssetId ?? "",
      allowDownload: initial?.allowDownload ?? true,
      distributionLicense: (initial?.distributionLicense as FormValues["distributionLicense"]) ?? "all_rights_reserved",
      seriesId: "",
      episodeNumber: 0,
      status: initial?.status ?? "draft",
      categoryIds: [],
      bibleReferenceIds: [],
    },
  });

  React.useEffect(() => {
    if (!initial) return;
    let active = true;
    adminRequest<{ categoryIds: string[]; bibleReferenceIds: string[]; seriesEpisodes: { seriesId: string; episodeNumber: number }[] }>(
      `/api/admin/sermons/${initial.id}`,
      "GET",
    )
      .then((d) => {
        if (!active) return;
        form.setValue("categoryIds", d.categoryIds ?? []);
        form.setValue("bibleReferenceIds", d.bibleReferenceIds ?? []);
        const ep = d.seriesEpisodes?.[0];
        if (ep) {
          setSeriesEpisode({ seriesId: ep.seriesId, episodeNumber: ep.episodeNumber });
          form.setValue("seriesId", ep.seriesId);
          form.setValue("episodeNumber", ep.episodeNumber);
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [initial, form]);

  const values = form.watch();

  async function handleUpload(kind: "audio" | "cover", file: File | undefined) {
    if (!file) return;
    setError(null);
    setUploading(kind);
    try {
      const asset = await uploadFile(file);
      form.setValue(kind === "audio" ? "audioAssetId" : "coverAssetId", asset.id, { shouldValidate: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(null);
    }
  }

  async function next() {
    const fields: (keyof FormValues)[][] = [
      ["title", "description", "presenterId", "churchId", "venue", "sermonDate", "language", "durationSeconds"],
      ["audioAssetId", "coverAssetId", "allowDownload", "distributionLicense"],
      ["categoryIds", "bibleReferenceIds", "seriesId", "episodeNumber", "status"],
    ];
    const valid = await form.trigger(fields[step]);
    if (valid) setStep(Math.min(STEPS.length - 1, step + 1));
  }

  async function onSubmit(data: FormValues) {
    setBusy(true);
    setError(null);
    try {
      const payload = {
        title: data.title,
        description: data.description,
        presenterId: data.presenterId || null,
        churchId: data.churchId || null,
        venue: data.venue || null,
        sermonDate: data.sermonDate || null,
        language: data.language,
        durationSeconds: Number(data.durationSeconds) || 0,
        audioAssetId: data.audioAssetId || null,
        coverAssetId: data.coverAssetId || null,
        allowDownload: data.allowDownload,
        distributionLicense: data.distributionLicense,
        status: data.status,
        reviewNote: data.reviewNote || "",
        categoryIds: data.categoryIds,
        bibleReferenceIds: data.bibleReferenceIds,
        seriesId: data.seriesId || null,
        episodeNumber: data.seriesId && data.episodeNumber > 0 ? Number(data.episodeNumber) : null,
      };
      if (initial) {
        await adminRequest(`/api/admin/sermons/${initial.id}`, "PATCH", payload);
      } else {
        await adminRequest("/api/admin/sermons", "POST", payload);
      }
      await onSaved();
      onCancel();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save sermon");
    } finally {
      setBusy(false);
    }
  }

  const toggleInArray = (field: "categoryIds" | "bibleReferenceIds", id: string) => {
    const current = form.getValues(field);
    form.setValue(field, current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);
  };

  const audioAsset = lists.mediaRows.find((m) => m.id === values.audioAssetId);
  const coverAsset = lists.mediaRows.find((m) => m.id === values.coverAssetId);

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="rounded-2xl border border-line bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Step {step + 1} of {STEPS.length}</p>
          <h3 className="sv-serif mt-1 text-xl font-bold text-ink">{initial ? "Edit sermon" : "New sermon"}</h3>
        </div>
        <div className="flex gap-1.5">
          {STEPS.map((s, i) => (
            <button
              key={s}
              type="button"
              onClick={() => i <= step && setStep(i)}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${i === step ? "bg-green text-white" : i < step ? "bg-chip text-green" : "bg-chip text-muted"}`}
            >
              {i < step ? <Check className="mr-1 inline h-3 w-3" /> : null}{i + 1}. {s}
            </button>
          ))}
        </div>
      </div>

      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</p>}

      {step === 0 && (
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 sm:col-span-2">
            <span className="text-xs font-semibold text-muted">Sermon title *</span>
            <Input placeholder="e.g. The Faithfulness of God in Uncertain Times" {...form.register("title")} />
            {form.formState.errors.title && <span className="text-xs text-red-600">{form.formState.errors.title.message}</span>}
          </label>
          <label className="space-y-1.5 sm:col-span-2">
            <span className="text-xs font-semibold text-muted">Description / summary</span>
            <Textarea rows={4} placeholder="A short summary of the messageâ€¦" {...form.register("description")} />
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-muted">Presenter</span>
            <select className="h-10 w-full rounded-xl border border-line bg-card px-3 text-sm text-ink" {...form.register("presenterId")}>
              <option value="">Select presenter</option>
              {lists.presenterRows.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-muted">Church</span>
            <select className="h-10 w-full rounded-xl border border-line bg-card px-3 text-sm text-ink" {...form.register("churchId")}>
              <option value="">Select church</option>
              {lists.churchRows.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label className="space-y-1.5 sm:col-span-2">
            <span className="text-xs font-semibold text-muted">Where it was recorded / held (optional)</span>
            <Input maxLength={200} placeholder="e.g. Highlands SDA Church, Camp Meeting, home fellowship" {...form.register("venue")} />
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-muted">Sermon date</span>
            <Input type="date" {...form.register("sermonDate")} />
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-muted">Language</span>
            <select className="h-10 w-full rounded-xl border border-line bg-card px-3 text-sm text-ink" {...form.register("language")}>
              {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.name} ({l.native})</option>)}
            </select>
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-muted">Duration (seconds)</span>
            <Input type="number" min={0} {...form.register("durationSeconds")} />
          </label>
        </div>
      )}

      {step === 1 && (
        <div className="mt-5 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-dashed border-line p-4">
              <p className="text-sm font-semibold text-ink">Audio file (MP3, M4A, WAV, OGG)</p>
              <p className="mt-1 text-xs text-muted">Uploads go directly to configured object storage via a presigned URL.</p>
              <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-chip px-3.5 py-2 text-sm font-semibold text-ink hover:bg-line">
                {uploading === "audio" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                {uploading === "audio" ? "Uploadingâ€¦" : "Choose audio"}
                <input
                  type="file"
                  accept="audio/mpeg,audio/mp3,audio/mp4,audio/wav,audio/ogg"
                  className="sr-only"
                  onChange={(e) => handleUpload("audio", e.target.files?.[0])}
                />
              </label>
              {audioAsset && <p className="mt-2 text-xs text-green">âœ“ {audioAsset.fileName} ({formatBytes(audioAsset.sizeBytes)})</p>}
              <Input className="mt-2 text-xs" placeholder="Or paste a verified audio asset UUID" {...form.register("audioAssetId")} />
            </div>
            <div className="rounded-xl border border-dashed border-line p-4">
              <p className="text-sm font-semibold text-ink">Cover image (JPG, PNG, WebP)</p>
              <p className="mt-1 text-xs text-muted">Optional artwork shown on sermon cards.</p>
              <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-chip px-3.5 py-2 text-sm font-semibold text-ink hover:bg-line">
                {uploading === "cover" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                {uploading === "cover" ? "Uploadingâ€¦" : "Choose image"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(e) => handleUpload("cover", e.target.files?.[0])}
                />
              </label>
              {coverAsset && <p className="mt-2 text-xs text-green">âœ“ {coverAsset.fileName} ({formatBytes(coverAsset.sizeBytes)})</p>}
              <Input className="mt-2 text-xs" placeholder="Or paste a verified cover asset UUID" {...form.register("coverAssetId")} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5">
              <span className="text-xs font-semibold text-muted">Distribution license</span>
              <select className="h-10 w-full rounded-xl border border-line bg-card px-3 text-sm text-ink" {...form.register("distributionLicense")}>
                <option value="all_rights_reserved">All rights reserved</option>
                <option value="cc_by">CC BY â€” Attribution</option>
                <option value="cc_by_nc">CC BY-NC â€” Non-commercial</option>
                <option value="cc_by_sa">CC BY-SA â€” ShareAlike</option>
                <option value="public_domain">Public domain</option>
              </select>
            </label>
            <label className="flex items-end gap-2.5 pb-2.5 text-sm text-ink">
              <input type="checkbox" className="h-4 w-4 accent-[var(--green)]" {...form.register("allowDownload")} />
              Allow listeners to download this sermon
            </label>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="mt-5 space-y-5">
          <div>
            <p className="text-xs font-semibold text-muted">Categories</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {lists.categoryRows.map((c) => {
                const active = values.categoryIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleInArray("categoryIds", c.id)}
                    className={`sv-chip px-3 py-1.5 text-xs ${active ? "bg-green text-white" : ""}`}
                  >
                    {c.name}
                  </button>
                );
              })}
              {!lists.categoryRows.length && <p className="text-xs text-muted">No categories yet â€” add some in the Categories tab.</p>}
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold text-muted">Bible references</p>
            <div className="mt-2 flex max-h-40 flex-wrap gap-2 overflow-y-auto rounded-xl border border-line p-3">
              {bibleReferences.map((b) => {
                const active = values.bibleReferenceIds.includes(b.id);
                return (
                  <button
                    key={b.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleInArray("bibleReferenceIds", b.id)}
                    className={`sv-chip px-3 py-1 text-xs ${active ? "bg-green text-white" : ""}`}
                  >
                    {b.label}
                  </button>
                );
              })}
              {!bibleReferences.length && <p className="text-xs text-muted">No Bible references in the database.</p>}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="space-y-1.5">
              <span className="text-xs font-semibold text-muted">Series</span>
              <select
                className="h-10 w-full rounded-xl border border-line bg-card px-3 text-sm text-ink"
                value={values.seriesId || seriesEpisode?.seriesId || ""}
                onChange={(e) => {
                  const sid = e.target.value;
                  form.setValue("seriesId", sid);
                  const ep = initial
                    ? // episode ordering is edited in the Series tab; preserve existing when possible
                      sid === seriesEpisode?.seriesId ? seriesEpisode.episodeNumber : 0
                    : 0;
                  form.setValue("episodeNumber", ep);
                }}
              >
                <option value="">Not part of a series</option>
                {lists.seriesRows.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="text-xs font-semibold text-muted">Episode number</span>
              <Input type="number" min={0} max={999} {...form.register("episodeNumber")} />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs font-semibold text-muted">Status</span>
              <select className="h-10 w-full rounded-xl border border-line bg-card px-3 text-sm text-ink" {...form.register("status")}>
                <option value="draft">Draft</option>
                <option value="pending_review">Pending review</option>
                <option value="changes_requested">Changes requested</option>
                <option value="published">Published</option>
                <option value="rejected">Rejected</option>
                <option value="archived">Archived</option>
              </select>
            </label>
            <label className="space-y-1.5 sm:col-span-2">
              <span className="text-xs font-semibold text-muted">Review note (required when requesting changes or rejecting)</span>
              <Textarea rows={3} placeholder="Explain what needs to change, or why it was rejected..." {...form.register("reviewNote")} />
            </label>
          </div>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <div className="flex gap-2">
          {step > 0 && <Button type="button" variant="outline" onClick={() => setStep(step - 1)}><ArrowLeft className="h-4 w-4" /> Back</Button>}
          <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
        </div>
        {step < STEPS.length - 1 ? (
          <Button type="button" onClick={next}>Continue <ArrowRight className="h-4 w-4" /></Button>
        ) : (
          <Button type="submit" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {initial ? "Save changes" : "Create sermon"}
          </Button>
        )}
      </div>
    </form>
  );
}

