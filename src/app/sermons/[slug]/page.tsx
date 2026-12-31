import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpen, Calendar, Clock, Globe, Layers, Mic2 } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getSermonBySlug, getSermonCards } from "@/lib/queries";
import { getSermonComments } from "@/lib/comments";
import { formatDate, formatDuration, languageName } from "@/lib/utils";
import { SermonAudioPlayer } from "@/components/sermon-audio-player";
import { SermonDetailActions } from "@/components/sermon-detail-actions";
import { CommentSection } from "@/components/comment-section";
import { SermonCard } from "@/components/sermon-card";
import { SectionHeader } from "@/components/section-header";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const sermon = await getSermonBySlug(slug);
  if (!sermon) return { title: "Sermon not found" };
  const description = sermon.description.slice(0, 180) || `${sermon.title} — a sermon on Sabbath Voice.`;
  return {
    title: sermon.title,
    description,
    openGraph: {
      title: sermon.title,
      description,
      type: "article",
      images: sermon.coverUrl ? [{ url: sermon.coverUrl }] : undefined,
    },
  };
}

export default async function SermonDetailPage({ params }: Props) {
  const { slug } = await params;
  const user = await getCurrentUser();
  const sermon = await getSermonBySlug(slug);
  if (!sermon) notFound();

  const [comments, related, presenterSermons, seriesEpisodes] = await Promise.all([
    getSermonComments(sermon.id, user?.id ?? null),
    getSermonCards({ where: undefined, limit: 12 }),
    sermon.presenterId ? getSermonCards({ where: undefined, limit: 6 }) : Promise.resolve([]),
    sermon.seriesMemberships[0]
      ? import("@/lib/queries").then((q) => q.getSeriesBySlug(sermon.seriesMemberships[0].seriesSlug))
      : Promise.resolve(null),
  ]);

  // Filter related collections without extra DB round trips
  const relatedList = related.filter((s) => s.id !== sermon.id).slice(0, 3);
  const presenterList = presenterSermons.filter((s) => s.presenter?.id === sermon.presenterId && s.id !== sermon.id).slice(0, 3);
  const seriesList = seriesEpisodes?.episodes.filter((e) => e.sermon.id !== sermon.id).slice(0, 8) ?? [];

  return (
    <div className="sv-container py-8">
      <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2 text-xs text-muted">
        <Link href="/" className="hover:text-green">Home</Link><span>/</span>
        <Link href="/discover" className="hover:text-green">Sermons</Link><span>/</span>
        <span className="truncate text-ink">{sermon.title}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          <div className="overflow-hidden rounded-3xl border border-line bg-card">
            <div className="relative aspect-[16/9] w-full bg-gradient-to-br from-navy via-indigo to-amber/70">
              {sermon.coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={sermon.coverUrl} alt={sermon.title} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-white/85">
                  <span className="sv-serif text-6xl font-bold">SV</span>
                  <span className="text-xs uppercase tracking-[0.25em] text-amber">The Word · The Message · The Voice</span>
                </div>
              )}
            </div>
            <div className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-chip px-3 py-1 text-xs font-semibold text-ink">{languageName(sermon.language)}</span>
                {sermon.categories.map((c) => (
                  <Link key={c.id} href={`/discover?category=${c.slug}`} className="rounded-full bg-chip px-3 py-1 text-xs font-semibold text-ink hover:text-green">{c.name}</Link>
                ))}
              </div>
              <h1 className="sv-serif mt-4 text-3xl font-bold leading-tight text-ink sm:text-4xl">{sermon.title}</h1>
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
                {sermon.presenter && (
                  <Link href={`/presenters/${sermon.presenter.slug}`} className="inline-flex items-center gap-1.5 font-semibold text-ink hover:text-green">
                    <Mic2 className="h-4 w-4 text-gold" /> {sermon.presenter.name}
                  </Link>
                )}
                {sermon.church && (
                  <Link href={`/churches/${sermon.church.slug}`} className="inline-flex items-center gap-1.5 hover:text-green">
                    <BookOpen className="h-4 w-4 text-gold" /> {sermon.church.name}
                  </Link>
                )}
                <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4 text-gold" /> {formatDuration(sermon.durationSeconds)}</span>
                {sermon.sermonDate && <span className="inline-flex items-center gap-1.5"><Calendar className="h-4 w-4 text-gold" /> {formatDate(sermon.sermonDate)}</span>}
                <span className="inline-flex items-center gap-1.5"><Globe className="h-4 w-4 text-gold" /> {languageName(sermon.language)}</span>
              </div>

              <div className="mt-6">
                {sermon.audio ? (
                  <SermonAudioPlayer
                    sermon={{
                      id: sermon.id,
                      slug: sermon.slug,
                      title: sermon.title,
                      durationSeconds: sermon.durationSeconds,
                      coverUrl: sermon.coverUrl,
                      audioUrl: sermon.audio.url,
                      allowDownload: sermon.allowDownload,
                      presenter: sermon.presenter ? { name: sermon.presenter.name } : null,
                      church: sermon.church ? { name: sermon.church.name } : null,
                    }}
                  />
                ) : (
                  <div className="rounded-2xl border border-dashed border-line p-6 text-center text-sm text-muted">
                    Audio for this sermon is not yet available.
                  </div>
                )}
              </div>

              <div className="mt-5">
                <SermonDetailActions
                  sermonId={sermon.id}
                  title={sermon.title}
                  audioAssetId={sermon.audio?.id ?? null}
                  audioUrl={sermon.audio?.url ?? ""}
                  allowDownload={sermon.allowDownload}
                  initialLikeCount={sermon.likeCount}
                />
              </div>

              {sermon.video && (
                <div className="mt-6">
                  <h2 className="sv-serif text-lg font-bold text-ink">Video</h2>
                  <video controls preload="metadata" src={sermon.video.url} className="mt-3 aspect-video w-full rounded-2xl bg-navy" />
                </div>
              )}
            </div>
          </div>

          {sermon.description && (
            <section className="rounded-2xl border border-line bg-card p-6">
              <h2 className="sv-serif text-xl font-bold text-ink">About this message</h2>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-ink/90">{sermon.description}</p>
            </section>
          )}

          <CommentSection sermonId={sermon.id} initialComments={comments} authenticated={Boolean(user)} />
        </div>

        <aside className="space-y-6">
          {sermon.bibleReferences.length > 0 && (
            <div className="rounded-2xl border border-line bg-card p-5">
              <h2 className="sv-serif flex items-center gap-2 text-lg font-bold text-ink"><BookOpen className="h-4 w-4 text-gold" /> Bible references</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {sermon.bibleReferences.map((r) => (
                  <Link key={r.id} href={`/discover?bible=${encodeURIComponent(r.label)}`} className="rounded-xl bg-chip px-3 py-1.5 text-sm font-semibold text-ink hover:text-green">
                    {r.label}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {sermon.seriesMemberships.length > 0 && (
            <div className="rounded-2xl border border-line bg-card p-5">
              <h2 className="sv-serif flex items-center gap-2 text-lg font-bold text-ink"><Layers className="h-4 w-4 text-gold" /> Part of a series</h2>
              {sermon.seriesMemberships.map((s) => (
                <Link key={s.seriesId} href={`/series/${s.seriesSlug}`} className="mt-3 block rounded-xl bg-chip p-3 hover:opacity-90">
                  <p className="text-sm font-semibold text-ink">{s.seriesTitle}</p>
                  <p className="text-xs text-muted">Episode {s.episodeNumber}</p>
                </Link>
              ))}
            </div>
          )}

          {sermon.presenter && (
            <div className="rounded-2xl border border-line bg-card p-5">
              <h2 className="sv-serif text-lg font-bold text-ink">Presenter</h2>
              <Link href={`/presenters/${sermon.presenter.slug}`} className="mt-3 flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-navy to-indigo text-amber">
                  {sermon.presenter.photoAssetId ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/api/media/${sermon.presenter.photoAssetId}/stream`} alt="" className="h-full w-full object-cover" />
                  ) : <Mic2 className="h-5 w-5" />}
                </div>
                <div>
                  <p className="font-semibold text-ink hover:text-green">{sermon.presenter.name}</p>
                  <p className="text-xs text-muted">{sermon.presenter.title || "Presenter"}</p>
                </div>
              </Link>
            </div>
          )}

          {sermon.church && (
            <div className="rounded-2xl border border-line bg-card p-5">
              <h2 className="sv-serif text-lg font-bold text-ink">Church</h2>
              <Link href={`/churches/${sermon.church.slug}`} className="mt-2 block font-semibold text-green hover:underline">{sermon.church.name}</Link>
              <p className="mt-1 text-xs text-muted">{sermon.church.city}, {sermon.church.country} · {sermon.church.denomination}</p>
            </div>
          )}

          {seriesList.length > 0 && (
            <section>
              <SectionHeader title="More in this series" href={`/series/${sermon.seriesMemberships[0].seriesSlug}`} />
              <div className="space-y-3">
                {seriesList.map(({ episodeNumber, sermon: s }) => (
                  <SermonCard key={s.id} sermon={s} compact />
                ))}
              </div>
            </section>
          )}

          {presenterList.length > 0 && (
            <section>
              <SectionHeader title="More from this presenter" href={sermon.presenter ? `/presenters/${sermon.presenter.slug}` : "/presenters"} />
              <div className="space-y-3">
                {presenterList.map((s) => <SermonCard key={s.id} sermon={s} compact />)}
              </div>
            </section>
          )}
        </aside>
      </div>

      {relatedList.length > 0 && (
        <section className="mt-14">
          <SectionHeader title="You may also like" href="/discover" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {relatedList.map((s) => <SermonCard key={s.id} sermon={s} queue={relatedList} />)}
          </div>
        </section>
      )}
    </div>
  );
}
