import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Building2, MapPin } from "lucide-react";
import { getChurchBySlug } from "@/lib/queries";
import { SermonCard } from "@/components/sermon-card";
import { EmptyState } from "@/components/section-header";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const c = await getChurchBySlug(slug);
  return c ? { title: c.name, description: c.description || `Messages from ${c.name}` } : { title: "Church not found" };
}

export default async function ChurchDetailPage({ params }: Props) {
  const { slug } = await params;
  const church = await getChurchBySlug(slug);
  if (!church) notFound();

  return (
    <div className="sv-container py-10">
      <div className="overflow-hidden rounded-3xl border border-line bg-gradient-to-br from-navy via-indigo to-terracotta text-white">
        <div className="flex flex-col items-start gap-6 p-8 sm:p-12 md:flex-row md:items-center">
          <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-3xl border border-amber/50 bg-navy/60 text-amber">
            {church.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={church.logoUrl} alt="" className="h-full w-full object-cover" />
            ) : <Building2 className="h-11 w-11" />}
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-amber">{church.denomination}</p>
            <h1 className="sv-serif mt-2 text-3xl font-bold sm:text-4xl">{church.name}</h1>
            <p className="mt-2 flex items-center gap-1.5 text-sm text-white/80">
              <MapPin className="h-4 w-4 text-amber" />
              {[church.location, church.city, church.country].filter(Boolean).join(", ")}
            </p>
            {church.description && <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/85">{church.description}</p>}
            {church.website && (
              <a href={church.website} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm font-semibold text-amber hover:underline">
                Visit church website →
              </a>
            )}
          </div>
        </div>
      </div>

      {church.presenters.length > 0 && (
        <section className="mt-10">
          <h2 className="sv-serif text-2xl font-bold text-ink">Presenters</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {church.presenters.map((p) => (
              <Link key={p.id} href={`/presenters/${p.slug}`} className="sv-card flex items-center gap-3 p-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-chip text-green">
                  {p.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.photoUrl} alt="" className="h-full w-full object-cover" />
                  ) : <Building2 className="h-5 w-5" />}
                </div>
                <div className="min-w-0">
                  <p className="sv-serif truncate font-semibold text-ink">{p.name}</p>
                  <p className="truncate text-xs text-muted">{p.title || "Presenter"}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {church.series.length > 0 && (
        <section className="mt-10">
          <h2 className="sv-serif text-2xl font-bold text-ink">Series</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {church.series.map((s) => (
              <Link key={s.id} href={`/series/${s.slug}`} className="sv-chip">{s.title}</Link>
            ))}
          </div>
        </section>
      )}

      <section className="mt-10">
        <h2 className="sv-serif text-2xl font-bold text-ink">Messages ({church.sermons.length})</h2>
        {church.sermons.length ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {church.sermons.map((sermon) => <SermonCard key={sermon.id} sermon={sermon} queue={church.sermons} />)}
          </div>
        ) : <div className="mt-5"><EmptyState title="No published messages yet" /></div>}
      </section>
    </div>
  );
}
