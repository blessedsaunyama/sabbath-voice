import { searchSermons } from "@/lib/queries";
import { jsonError, jsonOk, requireRateLimit } from "@/lib/api";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const limited = requireRateLimit(request, "search", 120, 60_000);
  if (limited) return limited;
  const url = new URL(request.url);
  const p = url.searchParams;
  const page = Number(p.get("page") || 1);
  const pageSize = Number(p.get("pageSize") || 12);
  const result = await searchSermons({
    q: p.get("q") || undefined,
    category: p.get("category") || undefined,
    language: p.get("language") || undefined,
    presenter: p.get("presenter") || undefined,
    church: p.get("church") || undefined,
    seriesSlug: p.get("series") || undefined,
    bible: p.get("bible") || undefined,
    from: p.get("from") || undefined,
    to: p.get("to") || undefined,
    sort: (["newest", "oldest", "popular"].includes(p.get("sort") || "") ? p.get("sort") : "newest") as "newest" | "oldest" | "popular",
    page: Number.isFinite(page) ? page : 1,
    pageSize: Number.isFinite(pageSize) ? pageSize : 12,
  });
  if (!result) return jsonError("Search failed", 500);
  return jsonOk(result);
}
