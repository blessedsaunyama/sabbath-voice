import type { MetadataRoute } from "next";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { churches, presenters, series, sermons } from "@/db/schema";

const appUrl = process.env.BETTER_AUTH_URL || process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base: MetadataRoute.Sitemap = ["", "/discover", "/series", "/presenters", "/churches", "/about"].map((path) => ({
    url: `${appUrl}${path}`,
    lastModified: new Date(),
    changeFrequency: path === "" ? "daily" : "weekly",
    priority: path === "" ? 1 : 0.7,
  }));

  try {
    const [published, allSeries, allPresenters, allChurches] = await Promise.all([
      db.select({ slug: sermons.slug, updatedAt: sermons.updatedAt }).from(sermons).where(eq(sermons.status, "published")).limit(1000),
      db.select({ slug: series.slug, updatedAt: series.updatedAt }).from(series).limit(500),
      db.select({ slug: presenters.slug, updatedAt: presenters.updatedAt }).from(presenters).limit(500),
      db.select({ slug: churches.slug, updatedAt: churches.updatedAt }).from(churches).limit(500),
    ]);
    return [
      ...base,
      ...published.map((r) => ({ url: `${appUrl}/sermons/${r.slug}`, lastModified: r.updatedAt, changeFrequency: "weekly" as const, priority: 0.9 })),
      ...allSeries.map((r) => ({ url: `${appUrl}/series/${r.slug}`, lastModified: r.updatedAt, changeFrequency: "weekly" as const, priority: 0.7 })),
      ...allPresenters.map((r) => ({ url: `${appUrl}/presenters/${r.slug}`, lastModified: r.updatedAt, changeFrequency: "monthly" as const, priority: 0.6 })),
      ...allChurches.map((r) => ({ url: `${appUrl}/churches/${r.slug}`, lastModified: r.updatedAt, changeFrequency: "monthly" as const, priority: 0.6 })),
    ];
  } catch {
    return base;
  }
}
