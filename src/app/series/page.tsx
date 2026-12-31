import Link from "next/link";
import { ArrowUpRight, Layers } from "lucide-react";
import { getSeriesList } from "@/lib/queries";
import { assetSrc } from "@/lib/media-url";
import { EmptyState } from "@/components/section-header";

export const metadata = { title: "Sermon series" };

export default async function SeriesPage() {
  const list = await getSeriesList();
  return (
    <div className="sv-container py-10">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Teaching journeys</p>
      <h1 className="sv-serif mt-2 text-3xl font-bold text-ink sm:text-4xl">Sermon series</h1>
      <p className="mt-2 text-muted">Browse complete series arranged in order, from first message to last.</p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.length === 0 ? (
          <div className="sm:col-span-2 lg:col-span-3"><EmptyState title="No series yet" description="Published sermon series will appear here." /></div>
        ) : list.map((s) => (
          <Link key={s.id} href={`/series/${s.slug}`} className="sv-card group flex flex-col overflow-hidden">
            <div className="relative aspect-[16/9] bg-gradient-to-br from-navy via-indigo to-amber/70">
              {s.coverAssetId && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={assetSrc(s.coverAssetId) ?? ""} alt="" loading="lazy" className="h-full w-full object-cover" />
              )}
              <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-navy/80 px-3 py-1 text-xs font-semibold text-white backdrop-blur">
                <Layers className="h-3.5 w-3.5 text-amber" /> {s.episodeCount} episode{s.episodeCount === 1 ? "" : "s"}
              </span>
            </div>
            <div className="flex flex-1 flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <h2 className="sv-serif text-lg font-bold text-ink">{s.title}</h2>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-muted group-hover:text-green" />
              </div>
              <p className="mt-2 line-clamp-3 flex-1 text-sm text-muted">{s.description || "A collection of messages in this series."}</p>
              {s.churchName && <p className="mt-4 text-xs font-semibold text-green">{s.churchName}</p>}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
