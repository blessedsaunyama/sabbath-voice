import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 90);
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  return `${m}:${String(sec).padStart(2, "0")}`;
}

export function formatBytes(bytes: number): string {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / Math.pow(1024, i)).toFixed(i ? 1 : 0)} ${units[i]}`;
}

export function formatDate(value: Date | string | null | undefined): string {
  if (!value) return "";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(d);
}

export const LANGUAGES = [
  { code: "en", name: "English", native: "English" },
  { code: "sn", name: "Shona", native: "chiShona" },
  { code: "nd", name: "Ndebele", native: "isiNdebele" },
  { code: "to", name: "Tonga", native: "chiTonga" },
  { code: "st", name: "Sotho", native: "Sesotho" },
] as const;

export function languageName(code: string): string {
  return LANGUAGES.find((l) => l.code === code)?.name ?? code.toUpperCase();
}

/** Approximates sunset at 18:00 local time. Client-only helper. */
export function sabbathCountdown(now = new Date()) {
  const day = now.getDay();
  const start = new Date(now);
  start.setHours(18, 0, 0, 0);
  start.setDate(now.getDate() + ((5 - day + 7) % 7));
  const end = new Date(start);
  end.setDate(start.getDate() + 1);
  if (now >= start && now < end) {
    return { on: true, ms: end.getTime() - now.getTime(), endsAt: end };
  }
  if (now >= end) start.setDate(start.getDate() + 7);
  return { on: false, ms: start.getTime() - now.getTime(), startsAt: start };
}
