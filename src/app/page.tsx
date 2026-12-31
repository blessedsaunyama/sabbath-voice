import Link from "next/link";
import { ArrowUpRight, BookOpen, Headphones, Mic2, Sparkles } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getHomeData } from "@/lib/queries";
import { languageName } from "@/lib/utils";
import { SearchBar } from "@/components/search-bar";
import { SermonCard } from "@/components/sermon-card";
import { SectionHeader, EmptyState } from "@/components/section-header";

const CATEGORY_IMAGES = [
  "/images/cover-bible-study.jpg",
  "/images/cover-pulpit.jpg",
  "/images/cover-worship.jpg",
  "/images/cover-baptism.jpg",
  "/images/cover-adventist-sabbath.jpg",
  "/images/cover-victoria-falls.jpg",
  "/images/cover-bible-pen.jpg",
  "/images/cover-sabbath-sunset.jpg",
];

export default async function HomePage() {
  const user = await getCurrentUser();
  const data = await getHomeData(user?.id ?? null);

  return (
    <div>
      <section className="sv-hero">
        <div className="sv-container grid items-center gap-10 py-12 sm:py-16 lg:min-h-[590px] lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.72fr)] lg:gap-14 lg:py-20">
          <div className="relative z-10 max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/90 backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-amber shadow-[0_0_12px_var(--amber)]" />
              Rooted in Zimbabwe · Seventh-day Adventist voices
            </div>
            <h1 className="sv-serif mt-6 text-4xl font-bold leading-[1.04] tracking-tight sm:text-5xl lg:text-[4.25rem]">
              Faith for the <span className="text-amber">journey.</span><br />
              Voices from <span className="text-amber">home.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-white/80 sm:text-lg">
              Find a message for the moment you&apos;re in. Listen to sermons, Bible studies and ministry audio from across Zimbabwe, in the languages we know.
            </p>
            <div className="mt-7 max-w-xl">
              <SearchBar placeholder="Search messages, speakers or Scripture" />
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              {data.categories.slice(0, 5).map((c) => (
                <Link
                  key={c.id}
                  href={`/discover?category=${c.slug}`}
                  className="rounded-full border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white/90 backdrop-blur-sm transition-colors hover:border-amber/70 hover:bg-white/15 hover:text-white"
                >
                  {c.name}
                </Link>
              ))}
              <Link href="/discover" className="px-1 py-2 text-xs font-semibold text-amber hover:text-white">
                Explore all <ArrowUpRight className="ml-0.5 inline h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/15 pt-5 text-xs font-medium text-white/70">
              <span>Listen freely</span><span aria-hidden="true" className="text-amber">✦</span>
              <span>English</span><span aria-hidden="true" className="text-amber">·</span>
              <span>chiShona</span><span aria-hidden="true" className="text-amber">·</span>
              <span>isiNdebele</span>
            </div>
          </div>

          <aside className="relative mx-auto hidden w-full max-w-[390px] lg:block" aria-label="Sabbath Voice featured artwork">
            <div className="absolute -inset-3 rotate-3 rounded-[2rem] border border-amber/35 bg-amber/10" />
            <div className="relative aspect-[4/5] overflow-hidden rounded-[1.75rem] border border-white/20 bg-navy shadow-2xl shadow-black/25">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/cover-bible-study.jpg" alt="An open Bible ready for study" className="absolute inset-0 h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#111a2d] via-[#111a2d]/25 to-[#111a2d]/5" />
              <div className="absolute inset-x-0 bottom-0 p-6 text-white sm:p-7">
                <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-amber">
                  <BookOpen className="h-4 w-4" /> A growing ministry archive
                </div>
                <p className="sv-serif mt-3 text-2xl font-bold leading-tight sm:text-3xl">A message to carry with you.</p>
                <p className="mt-2 text-sm leading-relaxed text-white/75">Sermons, studies and stories of faith, all in one place.</p>
                <div className="mt-5 flex items-center gap-2 border-t border-white/15 pt-4 text-xs font-medium text-white/75">
                  <span className="rounded-full bg-white/10 px-2.5 py-1">Zimbabwe</span>
                  <span>·</span><span>Faith</span><span>·</span><span>Community</span>
                </div>
              </div>
              <div className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-navy/35 text-amber backdrop-blur-sm">
                <Headphones className="h-5 w-5" />
              </div>
            </div>
          </aside>
        </div>
      </section>

      <div className="sv-container space-y-14 py-10">
        {data.continueListening.length > 0 && (
          <section>
            <SectionHeader title="Continue listening" subtitle="Pick up right where you left off" href="/library" linkLabel="My library" />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.continueListening.map(({ sermon, positionSeconds, durationSeconds }) => (
                <SermonCard
                  key={sermon.id}
                  sermon={sermon}
                  progress={durationSeconds ? (positionSeconds / durationSeconds) * 100 : 0}
                />
              ))}
            </div>
          </section>
        )}

        <section>
          <SectionHeader title="Popular sermons" subtitle="Messages listeners return to most" href="/discover?sort=popular" />
          {data.popular.length ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.popular.map((sermon) => <SermonCard key={sermon.id} sermon={sermon} queue={data.popular} />)}
            </div>
          ) : (
            <EmptyState title="No sermons published yet" description="Once ministries publish their first messages, they will appear here." />
          )}
        </section>

        <section className="overflow-hidden rounded-3xl border border-line bg-card">
          <div className="grid md:grid-cols-5">
            <div className="relative min-h-[220px] md:col-span-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/cover-bible-study.jpg" alt="An open Bible in morning light" className="absolute inset-0 h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-navy/60 via-transparent to-transparent" />
            </div>
            <div className="flex flex-col justify-center p-7 sm:p-10 md:col-span-3">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">For every home, every village, every language</p>
              <h2 className="sv-serif mt-3 text-2xl font-bold leading-tight text-ink sm:text-3xl">
                The Word spoken in the voices we know
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                From Harare to Bulawayo, Masvingo to Victoria Falls — Sabbath Voice gathers messages from the pastors, evangelists, elders and Bible teachers shepherding our churches. Save a message for the journey, share it with family, and listen again in the language of your heart.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                {["English", "chiShona", "isiNdebele"].map((label) => (
                  <span key={label} className="rounded-full bg-chip px-3 py-1 text-xs font-semibold text-ink">{label}</span>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section>
          <SectionHeader title="Browse by category" href="/discover" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {data.categories.map((c, i) => (
              <Link
                key={c.id}
                href={`/discover?category=${c.slug}`}
                className="sv-card group relative flex min-h-[108px] items-end overflow-hidden p-4 text-sm font-semibold text-white"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={CATEGORY_IMAGES[i % CATEGORY_IMAGES.length]}
                  alt=""
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <span className="absolute inset-0 bg-gradient-to-t from-navy/90 via-navy/45 to-navy/10" />
                <span className="relative flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-amber" /> {c.name}
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section>
          <SectionHeader title="Recently published" subtitle="Fresh from the pulpit" href="/discover?sort=newest" />
          {data.recent.length ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.recent.map((sermon) => <SermonCard key={sermon.id} sermon={sermon} queue={data.recent} />)}
            </div>
          ) : <EmptyState title="Nothing here yet" />}
        </section>

        {data.languages.length > 0 && (
          <section>
            <SectionHeader title="Browse by language" subtitle="The Word in the language of your heart" />
            <div className="flex flex-wrap gap-3">
              {data.languages.map((row) => (
                <Link
                  key={row.language}
                  href={`/discover?language=${row.language}`}
                  className="sv-chip inline-flex items-center gap-2 px-4 py-2.5"
                >
                  {languageName(row.language)} <span className="text-xs opacity-70">{row.count}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {data.series.length > 0 && (
          <section>
            <SectionHeader title="Sermon series" subtitle="Complete teaching journeys" href="/series" />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.series.map((s) => (
                <Link key={s.id} href={`/series/${s.slug}`} className="sv-card group block p-5">
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-chip px-2.5 py-1 text-xs font-semibold text-ink">{s.episodeCount} episodes</span>
                    <ArrowUpRight className="h-4 w-4 text-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                  <h3 className="sv-serif mt-4 text-lg font-bold text-ink">{s.title}</h3>
                  <p className="mt-1 line-clamp-2 text-sm text-muted">{s.description || "A curated series of messages."}</p>
                  {s.churchName && <p className="mt-3 text-xs font-semibold text-green">{s.churchName}</p>}
                </Link>
              ))}
            </div>
          </section>
        )}

        {data.presenters.length > 0 && (
          <section>
            <SectionHeader title="Featured presenters" subtitle="Pastors, evangelists & Bible teachers" href="/presenters" />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.presenters.map((p) => (
                <Link key={p.id} href={`/presenters/${p.slug}`} className="sv-card flex items-center gap-4 p-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-navy to-indigo text-lg font-bold text-amber">
                    {p.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.photoUrl} alt="" className="h-full w-full object-cover" />
                    ) : <Mic2 className="h-6 w-6" />}
                  </div>
                  <div className="min-w-0">
                    <h3 className="sv-serif truncate font-semibold text-ink">{p.name}</h3>
                    <p className="truncate text-xs text-muted">{p.title || p.churchName || "Presenter"}</p>
                    <p className="mt-1 text-xs font-medium text-green">{p.sermonCount} sermons</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {data.churches.length > 0 && (
          <section>
            <SectionHeader title="Recently added churches" subtitle="Ministries sharing on Sabbath Voice" href="/churches" />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.churches.map((c) => (
                <Link key={c.id} href={`/churches/${c.slug}`} className="sv-card flex items-center gap-4 p-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-chip text-green">
                    {c.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={c.logoUrl} alt="" className="h-full w-full object-cover" />
                    ) : <Headphones className="h-6 w-6" />}
                  </div>
                  <div className="min-w-0">
                    <h3 className="sv-serif truncate font-semibold text-ink">{c.name}</h3>
                    <p className="truncate text-xs text-muted">{c.city ? `${c.city}, ` : ""}Zimbabwe</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section className="sv-cta-band rounded-3xl p-8 text-white shadow-lg sm:p-12">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-amber"><Sparkles className="h-4 w-4" /> For churches & ministries</p>
              <h2 className="sv-serif mt-3 text-2xl font-bold sm:text-3xl">Let your voice reach further</h2>
              <p className="mt-2 text-sm text-white/80">
                Upload sermons, organize series, and make your church&apos;s teaching archive available in English and Shona — with full ownership and distribution controls.
              </p>
            </div>
            <Link href="/signup" className="shrink-0 rounded-xl bg-amber px-5 py-3 text-sm font-bold text-navy transition-opacity hover:opacity-90">
              Create an account
            </Link>
          </div>
        </section>

        <section className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-line bg-card p-6 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Crafted with care</p>
            <p className="sv-serif mt-1 text-lg font-bold text-ink">Sabbath Voice by Blessed Saunyama</p>
            <p className="mt-1 text-sm text-muted">Designed and developed for the Adventist community in Zimbabwe. Explore the developer&apos;s work at saunyamabt.dev.</p>
          </div>
          <a
            href="https://saunyamabt.dev"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-gold px-4 py-2.5 text-sm font-semibold text-gold hover:bg-chip"
          >
            saunyamabt.dev <ArrowUpRight className="h-4 w-4" />
          </a>
        </section>
      </div>
    </div>
  );
}
