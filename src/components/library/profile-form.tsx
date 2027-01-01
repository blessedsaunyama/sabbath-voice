"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type Profile = {
  name: string;
  username: string | null;
  email: string;
  image: string | null;
  bio: string;
  churchAffiliation: string;
  country: string;
  location: string;
  phone: string | null;
  profileVisibility: { bio: boolean; churchAffiliation: boolean; country: boolean; location: boolean; phone: boolean; email: boolean };
};

export function ProfileForm({ initial }: { initial: Profile }) {
  const [form, setForm] = React.useState({
    name: initial.name || "",
    username: initial.username || "",
    bio: initial.bio || "",
    churchAffiliation: initial.churchAffiliation || "",
    country: initial.country || "",
    location: initial.location || "",
    phone: initial.phone || "",
    image: initial.image || "",
    profileVisibility: { ...initial.profileVisibility },
  });
  const [saving, setSaving] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }
  function setVis(key: keyof Profile["profileVisibility"], value: boolean) {
    setForm((f) => ({ ...f, profileVisibility: { ...f.profileVisibility, [key]: value } }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setMsg(null); setErr(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          username: form.username || null,
          phone: form.phone || null,
          image: form.image || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setErr(data.error || "Could not save profile."); return; }
      setMsg("Profile saved.");
    } finally { setSaving(false); }
  }

  const visRow = (key: keyof Profile["profileVisibility"], label: string) => (
    <label className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface px-3 py-2 text-sm">
      <span className="text-ink">{label}</span>
      <span className="flex items-center gap-2 text-xs text-muted">
        <span>{form.profileVisibility[key] ? "Public" : "Private"}</span>
        <input type="checkbox" checked={form.profileVisibility[key]} onChange={(e) => setVis(key, e.target.checked)} />
      </span>
    </label>
  );

  return (
    <form onSubmit={submit} className="sv-card mt-6 p-6 space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1.5"><span className="text-xs font-semibold text-muted">Full name</span><Input value={form.name} onChange={(e) => set("name", e.target.value)} required /></label>
        <label className="block space-y-1.5"><span className="text-xs font-semibold text-muted">Username</span><Input value={form.username} onChange={(e) => set("username", e.target.value)} placeholder="e.g. blessed.saunyama" /></label>
        <label className="block space-y-1.5 sm:col-span-2"><span className="text-xs font-semibold text-muted">Email (private by default)</span><Input value={initial.email} disabled /></label>
        <label className="block space-y-1.5 sm:col-span-2"><span className="text-xs font-semibold text-muted">Bio</span><Textarea value={form.bio} onChange={(e) => set("bio", e.target.value)} placeholder="A short bio about you" /></label>
        <label className="block space-y-1.5"><span className="text-xs font-semibold text-muted">Church affiliation</span><Input value={form.churchAffiliation} onChange={(e) => set("churchAffiliation", e.target.value)} placeholder="e.g. Nezvimbo SDA Church" /></label>
        <label className="block space-y-1.5"><span className="text-xs font-semibold text-muted">Location</span><Input value={form.location} onChange={(e) => set("location", e.target.value)} placeholder="City / town" /></label>
        <label className="block space-y-1.5"><span className="text-xs font-semibold text-muted">Country</span><Input value={form.country} onChange={(e) => set("country", e.target.value)} placeholder="Zimbabwe" /></label>
        <label className="block space-y-1.5"><span className="text-xs font-semibold text-muted">Phone (private by default)</span><Input value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+263..." /></label>
        <label className="block space-y-1.5 sm:col-span-2"><span className="text-xs font-semibold text-muted">Avatar image URL (optional)</span><Input value={form.image} onChange={(e) => set("image", e.target.value)} placeholder="https://..." /></label>
      </div>

      <div>
        <p className="text-sm font-semibold text-ink">Privacy settings</p>
        <p className="mt-1 text-xs text-muted">Choose what appears on your public presenter/comment identity. Email and phone are private by default.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {visRow("bio", "Bio")}
          {visRow("churchAffiliation", "Church affiliation")}
          {visRow("location", "Location")}
          {visRow("country", "Country")}
          {visRow("phone", "Phone number")}
          {visRow("email", "Email address")}
        </div>
      </div>

      {err && <p role="alert" className="text-sm text-red-600">{err}</p>}
      {msg && <p className="text-sm text-green">{msg}</p>}
      <div className="flex gap-3">
        <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save profile"}</Button>
      </div>
    </form>
  );
}
