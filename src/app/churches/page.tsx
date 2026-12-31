import type { Metadata } from "next";
import Link from "next/link";
import { asc, desc, eq, sql } from "drizzle-orm";
import { Building2 } from "lucide-react";
import { db } from "@/lib/db";
import { churches, presenters, sermons } from "@/db/schema";
import { assetSrc } from "@/lib/media-url";

export const metadata: Metadata = {
  title: "Churches",
  description: "Seventh-day Adventist churches and ministries publishing on Sabbath Voice.",
};

export default async function ChurchesPage() {
  const rows = await db
    .select({
      id: churches.id,
      name: churches.name,
      slug: churches.slug,
      description: churches.description,
      city: churches.city,
      location: churches.location,
      country: churches.country,
      denomination: churches.denomination,
      logoAssetId: churches.logoAssetId,
      sermonCount: sql<number>`(select count(*)::int from ${sermons} where ${sermons.churchId} = ${churches.id} and ${sermons.status} = 'published')`,
      presenterCount: sql<number>`(select count(*)::int from ${presenters} where ${presenters.churchId} = ${churches.id})`,
    })
    .from(churches)
    .orderBy(asc(churches.name), desc(churches.createdAt));

  return (
    <div className="sv-container py-10">
      <div className="sv-gold-rule" />
      <p className="mt-4 text-xs font-semibold uppercase tracking-[0.22em] text-gold">Ministries & congregations</p>
      <h1 className="sv-serif mt-2 text-3xl font-bold text-ink sm:text-4xl">Churches</h1>
      <p className="mt-2 max-w-2xl text-muted">Congregations across Zimbabwe and beyond sharing the Word through Sabbath Voice.</p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((c) => (
          <Link key={c.id} href={`/churches/${c.slug}`} className="sv-card flex flex-col p-5">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-chip text-green">
                {c.logoAssetId ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={assetSrc(c.logoAssetId) ?? ""} alt="" className="h-full w-full object-cover" />
                ) : <Building2 className="h-6 w-6" />}
              </div>
              <div className="min-w-0">
                <h2 className="sv-serif truncate text-lg font-bold text-ink">{c.name}</h2>
                <p className="truncate text-xs text-muted">{[c.location, c.city, c.country].filter(Boolean).join(", ")}</p>
              </div>
            </div>
            {c.description && <p className="mt-4 line-clamp-3 text-sm text-muted">{c.description}</p>}
            <p className="mt-auto pt-4 text-xs font-semibold text-gold">
              {c.sermonCount} messages · {c.presenterCount} presenters →
            </p>
          </Link>
        ))}
        {!rows.length && <p className="text-muted">No churches yet.</p>}
      </div>
    </div>
  );
}
