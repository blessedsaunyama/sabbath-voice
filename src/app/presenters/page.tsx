import type { Metadata } from "next";
import Link from "next/link";
import { Mic2 } from "lucide-react";
import { db } from "@/lib/db";
import { churches, presenters, sermons } from "@/db/schema";
import { desc, eq, sql } from "drizzle-orm";
import { assetSrc } from "@/lib/media-url";

export const metadata: Metadata = {
  title: "Presenters",
  description: "Pastors, evangelists and Bible teachers sharing sermons on Sabbath Voice.",
};

export default async function PresentersPage() {
  const rows = await db
    .select({
      id: presenters.id,
      name: presenters.name,
      slug: presenters.slug,
      title: presenters.title,
      biography: presenters.biography,
      photoAssetId: presenters.photoAssetId,
      district: presenters.district,
      churchName: presenters.churchName,
      linkedChurchName: churches.name,
      sermonCount: sql<number>`(select count(*)::int from ${sermons} where ${sermons.presenterId} = ${presenters.id} and ${sermons.status} = 'published')`,
    })
    .from(presenters)
    .leftJoin(churches, eq(presenters.churchId, churches.id))
    .orderBy(desc(sql`(select count(*) from ${sermons} where ${sermons.presenterId} = ${presenters.id} and ${sermons.status} = 'published')`), presenters.name);

  return (
    <div className="sv-container py-10">
      <div className="sv-gold-rule" />
      <p className="mt-4 text-xs font-semibold uppercase tracking-[0.22em] text-gold">Voices of faith</p>
      <h1 className="sv-serif mt-2 text-3xl font-bold text-ink sm:text-4xl">Presenters</h1>
      <p className="mt-2 max-w-2xl text-muted">The pastors, evangelists, elders and Bible teachers whose messages are gathered here.</p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((p) => (
          <Link key={p.id} href={`/presenters/${p.slug}`} className="sv-card flex flex-col p-5">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-navy to-indigo text-amber">
                {p.photoAssetId ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={assetSrc(p.photoAssetId) ?? ""} alt="" className="h-full w-full object-cover" />
                ) : <Mic2 className="h-7 w-7" />}
              </div>
              <div className="min-w-0">
                <h2 className="sv-serif truncate text-lg font-bold text-ink">{p.name}</h2>
                <p className="truncate text-xs text-muted">{p.title || "Presenter"}</p>
                {(p.district || p.churchName || p.linkedChurchName) && (
                  <p className="mt-1 truncate text-xs font-semibold text-green">
                    {[p.district, p.churchName || p.linkedChurchName].filter(Boolean).join(" · ")}
                  </p>
                )}
              </div>
            </div>
            {p.biography && <p className="mt-4 line-clamp-3 text-sm text-muted">{p.biography}</p>}
            <p className="mt-auto pt-4 text-xs font-semibold text-gold">{p.sermonCount} published {p.sermonCount === 1 ? "message" : "messages"} →</p>
          </Link>
        ))}
        {!rows.length && <p className="text-muted">No presenters yet.</p>}
      </div>
    </div>
  );
}
