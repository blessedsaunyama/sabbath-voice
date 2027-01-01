"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";

export function UploadField({
  label,
  kind,
  accept,
  value,
  onChange,
}: {
  label: string;
  kind: "audio" | "image";
  accept: string;
  value: string | null | undefined;
  onChange: (assetId: string | null) => void;
}) {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [name, setName] = React.useState<string | null>(null);

  async function handleFile(file: File) {
    setBusy(true); setError(null);
    try {
      const presign = await fetch("/api/upload/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileName: file.name, contentType: file.type || (kind === "audio" ? "audio/mpeg" : "image/jpeg"), sizeBytes: file.size, kind }),
      });
      const p = await presign.json().catch(() => ({}));
      if (!presign.ok) throw new Error(p.error || "Could not start upload");
      const put = await fetch(p.uploadUrl, { method: "PUT", headers: p.headers || { "Content-Type": file.type }, body: file });
      if (!put.ok) throw new Error("Upload failed");
      const verify = await fetch("/api/upload/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assetId: p.assetId }),
      });
      const v = await verify.json().catch(() => ({}));
      if (!verify.ok) throw new Error(v.error || "Could not verify upload");
      onChange(p.assetId);
      setName(file.name);
    } catch (e: any) {
      setError(e.message || "Upload failed");
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-1.5">
      <span className="text-xs font-semibold text-muted">{label}</span>
      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex cursor-pointer items-center rounded-xl border border-line bg-surface px-3 py-2 text-sm font-semibold text-ink hover:bg-chip">
          <input type="file" accept={accept} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleFile(f); e.currentTarget.value = ""; }} />
          {busy ? "Uploading..." : value ? "Replace file" : "Choose file"}
        </label>
        {value && <span className="text-xs text-green">{name || "Uploaded"}</span>}
        {value && <Button type="button" variant="ghost" size="sm" onClick={() => { onChange(null); setName(null); }}>Remove</Button>}
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
