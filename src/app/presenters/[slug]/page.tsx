import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpen, Mic2 } from "lucide-react";
import { getPresenterBySlug } from "@/lib/queries";
import { SermonCard } from "@/components/sermon-card";
import { EmptyState } from "@/components/section-header";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = await getPresenterBySlug(slug);
  return p ? { title: p.name, description: p.biography?.slice(0, 160) || `Sermons by ${p.name}` } : { title: "Presenter not found" };
}

export default async function PresenterDetailPage({ params }: Props) {
  const { slug } = await params;
  const p = await getPresenterBySlug(slug);
  if (!p) notFound();

  return (
    <div className="sv-container py-10">
      <div className="overflow-hidden rounded-3xl border border-line bg-gradient-to-br from-navy via-indigo to-terracotta text-white">
        <div className="flex flex-col items-start gap-6 p-8 sm:p-12 md:flex-row md:items-center">
          <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-amber/60 bg-navy/60 text-amber">
            {p.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.photoUrl} alt="" className="h-full w-full object-cover" />
            ) : <Mic2 className="h-12 w-12" />}
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-amber">{p.title || "Presenter"}</p>
            <h1 className="sv-serif mt-2 text-3xl font-bold sm:text-4xl">{p.name}</h1>
            {(p.district || p.churchName || p.church || (p as any).publicLocation) && (
              <p className="mt-2 text-sm font-semibold text-amber">
                {p.district && <span>{p.district}</span>}
                {p.district && (p.church || p.churchName) && <span> · </span>}
                {p.church ? (
                  <Link href={`/churches/${p.church.slug}`} className="hover:underline">
                    {p.church.name}
                  </Link>
                ) : p.churchName ? <span>{p.churchName}</span> : null}
                {(p as any).publicLocation ? <span>{(p.church || p.churchName || p.district) ? " · " : ""}{(p as any).publicLocation}</span> : null}
              </p>
            )}
            {p.biography && <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/85">{p.biography}</p>}
            {((p as any).publicEmail || (p as any).publicPhone) && (
              <p className="mt-3 text-sm text-white/80">
                {(p as any).publicEmail ? <span>{(p as any).publicEmail}</span> : null}
                {(p as any).publicEmail && (p as any).publicPhone ? <span> · </span> : null}
                {(p as any).publicPhone ? <span>{(p as any).publicPhone}</span> : null}
              </p>
            )}
          </div>
        </div>
      </div>

      {p.series.length > 0 && (
        <section className="mt-10">
          <h2 className="sv-serif text-2xl font-bold text-ink">Series featuring {p.name.split(" ")[0]}</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {p.series.map((s) => (
              <Link key={s.id} href={`/series/${s.slug}`} className="sv-chip inline-flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-green" /> {s.title}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mt-10">
        <h2 className="sv-serif text-2xl font-bold text-ink">Messages ({p.sermons.length})</h2>
        {p.sermons.length ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {p.sermons.map((sermon) => <SermonCard key={sermon.id} sermon={sermon} queue={p.sermons} />)}
          </div>
        ) : <div className="mt-5"><EmptyState title="No published messages yet" /></div>}
      </section>
    </div>
  );
}
