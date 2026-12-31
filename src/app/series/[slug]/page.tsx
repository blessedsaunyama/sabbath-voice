import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSeriesBySlug } from "@/lib/queries";
import { SermonCard } from "@/components/sermon-card";
import { EmptyState } from "@/components/section-header";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = await getSeriesBySlug(slug);
  return data ? { title: data.title, description: data.description || undefined } : { title: "Series not found" };
}

export default async function SeriesDetailPage({ params }: Props) {
  const { slug } = await params;
  const series = await getSeriesBySlug(slug);
  if (!series) notFound();

  return (
    <div className="sv-container py-10">
      <div className="overflow-hidden rounded-3xl border border-line bg-gradient-to-br from-navy via-indigo to-amber/70 text-white">
        <div className="grid gap-6 p-8 sm:p-12 md:grid-cols-[1fr_240px] md:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber">Sermon series · {series.episodes.length} episodes</p>
            <h1 className="sv-serif mt-3 text-3xl font-bold sm:text-5xl">{series.title}</h1>
            <p className="mt-4 max-w-2xl text-sm text-white/80 sm:text-base">{series.description}</p>
            {series.church && (
              <Link href={`/churches/${series.church.slug}`} className="mt-5 inline-block text-sm font-semibold text-amber hover:underline">
                {series.church.name}
              </Link>
            )}
          </div>
          {series.coverUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={series.coverUrl} alt="" className="aspect-square w-full rounded-2xl object-cover shadow-xl" />
          )}
        </div>
      </div>

      <div className="mt-10">
        <h2 className="sv-serif text-2xl font-bold text-ink">Episodes</h2>
        {series.episodes.length ? (
          <ol className="mt-5 space-y-4">
            {series.episodes.map(({ episodeNumber, sermon }) => (
              <li key={sermon.id} className="flex items-start gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-chip sv-serif text-lg font-bold text-green">
                  {episodeNumber}
                </span>
                <div className="min-w-0 flex-1">
                  <SermonCard sermon={sermon} compact queue={series.episodes.map((e) => e.sermon)} />
                </div>
              </li>
            ))}
          </ol>
        ) : <div className="mt-5"><EmptyState title="No published episodes yet" /></div>}
      </div>
    </div>
  );
}
