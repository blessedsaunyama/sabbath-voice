import Link from "next/link";
import { ChevronLeft, ChevronRight, SlidersHorizontal } from "lucide-react";
import { db } from "@/lib/db";
import { categories, churches, presenters, series } from "@/db/schema";
import { asc, desc } from "drizzle-orm";
import { searchSermons } from "@/lib/queries";
import { LANGUAGES } from "@/lib/utils";
import { SermonCard } from "@/components/sermon-card";
import { EmptyState } from "@/components/section-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const metadata = { title: "Discover sermons" };

type Params = Record<string, string | string[] | undefined>;
const val = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || "";

export default async function DiscoverPage({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const q = val(sp.q);
  const category = val(sp.category);
  const language = val(sp.language);
  const presenter = val(sp.presenter);
  const church = val(sp.church);
  const seriesSlug = val(sp.series);
  const bible = val(sp.bible);
  const from = val(sp.from);
  const to = val(sp.to);
  const sort = (["newest", "oldest", "popular"].includes(val(sp.sort)) ? val(sp.sort) : "newest") as "newest" | "oldest" | "popular";
  const page = Math.max(1, Number(val(sp.page)) || 1);

  const [result, catList, presenterList, churchList, seriesList] = await Promise.all([
    searchSermons({ q, category, language, presenter, church, seriesSlug, bible, from, to, sort, page, pageSize: 18 }),
    db.select().from(categories).orderBy(asc(categories.sortOrder)),
    db.select({ slug: presenters.slug, name: presenters.name }).from(presenters).orderBy(asc(presenters.name)),
    db.select({ slug: churches.slug, name: churches.name }).from(churches).orderBy(asc(churches.name)),
    db.select({ slug: series.slug, title: series.title }).from(series).orderBy(desc(series.createdAt)),
  ]);

  const queryString = (updates: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    const base: Record<string, string | number | undefined> = { q, category, language, presenter, church, series: seriesSlug, bible, from, to, sort, page };
    for (const [k, v] of Object.entries({ ...base, ...updates })) {
      if (v !== undefined && v !== "" && !(k === "page" && v === 1)) p.set(k, String(v));
    }
    return `/discover?${p.toString()}`;
  };

  return (
    <div className="sv-container py-10">
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Explore the archive</p>
        <h1 className="sv-serif mt-2 text-3xl font-bold text-ink sm:text-4xl">Discover sermons</h1>
        <p className="mt-2 text-muted">Search by title, topic, Bible reference, presenter, church or series.</p>
      </div>

      <form method="GET" action="/discover" className="rounded-2xl border border-line bg-card p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-ink">
          <SlidersHorizontal className="h-4 w-4 text-gold" /> Filters
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1.5 sm:col-span-2 lg:col-span-2">
            <span className="text-xs font-semibold text-muted">Search</span>
            <Input name="q" defaultValue={q} placeholder="Words, topic, Bible reference…" />
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-muted">Category</span>
            <select name="category" defaultValue={category} className="h-10 w-full rounded-xl border border-line bg-card px-3 text-sm text-ink">
              <option value="">All categories</option>
              {catList.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
            </select>
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-muted">Language</span>
            <select name="language" defaultValue={language} className="h-10 w-full rounded-xl border border-line bg-card px-3 text-sm text-ink">
              <option value="">All languages</option>
              {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.name} ({l.native})</option>)}
            </select>
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-muted">Presenter</span>
            <select name="presenter" defaultValue={presenter} className="h-10 w-full rounded-xl border border-line bg-card px-3 text-sm text-ink">
              <option value="">All presenters</option>
              {presenterList.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
            </select>
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-muted">Church</span>
            <select name="church" defaultValue={church} className="h-10 w-full rounded-xl border border-line bg-card px-3 text-sm text-ink">
              <option value="">All churches</option>
              {churchList.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
            </select>
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-muted">Series</span>
            <select name="series" defaultValue={seriesSlug} className="h-10 w-full rounded-xl border border-line bg-card px-3 text-sm text-ink">
              <option value="">All series</option>
              {seriesList.map((s) => <option key={s.slug} value={s.slug}>{s.title}</option>)}
            </select>
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-muted">Bible reference</span>
            <Input name="bible" defaultValue={bible} placeholder="e.g. Psalm 23, John 3:16" />
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-muted">Published from</span>
            <Input type="date" name="from" defaultValue={from} />
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-muted">Published to</span>
            <Input type="date" name="to" defaultValue={to} />
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-muted">Sort by</span>
            <select name="sort" defaultValue={sort} className="h-10 w-full rounded-xl border border-line bg-card px-3 text-sm text-ink">
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="popular">Most popular</option>
            </select>
          </label>
        </div>
        <div className="mt-4 flex items-center gap-2">
          <Button type="submit">Apply filters</Button>
          <Button asChild variant="ghost"><Link href="/discover">Clear all</Link></Button>
          <span className="ml-auto text-sm text-muted">{result.total} sermon{result.total === 1 ? "" : "s"}</span>
        </div>
      </form>

      <div className="mt-8">
        {result.items.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {result.items.map((sermon) => <SermonCard key={sermon.id} sermon={sermon} queue={result.items} />)}
          </div>
        ) : (
          <EmptyState
            title="No sermons match those filters"
            description="Try a broader search term or clear some filters to explore the full library."
          />
        )}
      </div>

      {result.pages > 1 && (
        <nav aria-label="Pagination" className="mt-8 flex items-center justify-center gap-3">
          {page > 1 && (
            <Button asChild variant="outline" size="sm"><Link href={queryString({ page: page - 1 })}><ChevronLeft className="h-4 w-4" /> Previous</Link></Button>
          )}
          <span className="text-sm text-muted">Page {result.page} of {result.pages}</span>
          {page < result.pages && (
            <Button asChild variant="outline" size="sm"><Link href={queryString({ page: page + 1 })}>Next <ChevronRight className="h-4 w-4" /></Link></Button>
          )}
        </nav>
      )}
    </div>
  );
}
