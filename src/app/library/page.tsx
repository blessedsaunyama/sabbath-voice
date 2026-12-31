import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getLibrary } from "@/lib/queries";
import { SermonCard } from "@/components/sermon-card";
import { EmptyState } from "@/components/section-header";
import { PlaylistManager } from "@/components/library/playlist-manager";

export const metadata: Metadata = {
  title: "My library",
  description: "Your saved sermons, listening history and playlists on Sabbath Voice.",
};

export const dynamic = "force-dynamic";

export default async function LibraryPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/library");
  const lib = await getLibrary(user.id);

  return (
    <div className="sv-container space-y-12 py-10">
      <div>
        <div className="sv-gold-rule" />
        <p className="mt-4 text-xs font-semibold uppercase tracking-[0.22em] text-gold">Your personal archive</p>
        <h1 className="sv-serif mt-2 text-3xl font-bold text-ink sm:text-4xl">My library</h1>
        <p className="mt-2 text-muted">Welcome back, {user.name}. Pick up where you left off or revisit saved messages.</p>
        <Link href="/library/profile" className="mt-3 inline-block text-sm font-semibold text-green hover:underline">Account settings →</Link>
      </div>

      <section>
        <h2 className="sv-serif text-2xl font-bold text-ink">Continue listening</h2>
        {lib.history.filter((h) => !h.completed).length ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {lib.history.filter((h) => !h.completed).slice(0, 6).map((h) => (
              <SermonCard
                key={h.sermonId}
                sermon={h.sermon!}
                progress={h.durationSeconds ? (h.positionSeconds / h.durationSeconds) * 100 : 0}
              />
            ))}
          </div>
        ) : <div className="mt-5"><EmptyState title="Nothing in progress" description="Start listening to a message and it will appear here." /></div>}
      </section>

      <section>
        <h2 className="sv-serif text-2xl font-bold text-ink">Bookmarked messages</h2>
        {lib.bookmarks.length ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {lib.bookmarks.map((s) => s && <SermonCard key={s.id} sermon={s} queue={lib.bookmarks as NonNullable<typeof s>[]} />)}
          </div>
        ) : <div className="mt-5"><EmptyState title="No bookmarks yet" description="Tap the bookmark icon on any sermon to save it for later." /></div>}
      </section>

      <section>
        <h2 className="sv-serif text-2xl font-bold text-ink">Liked messages</h2>
        {lib.liked.length ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {lib.liked.map((s) => s && <SermonCard key={s.id} sermon={s} />)}
          </div>
        ) : <div className="mt-5"><EmptyState title="No liked messages yet" /></div>}
      </section>

      <section>
        <h2 className="sv-serif text-2xl font-bold text-ink">Playlists</h2>
        <div className="mt-5">
          <PlaylistManager
            initial={lib.playlists.map((p) => ({
              id: p.id,
              title: p.title,
              description: p.description,
              isPublic: p.isPublic,
              sermonIds: [],
            }))}
          />
        </div>
      </section>
    </div>
  );
}
