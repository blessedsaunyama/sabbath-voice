import { and, desc, eq, ne } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  categories,
  churches,
  mediaAssets,
  presenters,
  reports,
  series,
  seriesEpisodes,
  sermonBibleReferences,
  sermonCategories,
  sermons,
  users,
} from "@/db/schema";
import { slugify } from "@/lib/utils";
import type { SermonInput } from "@/lib/validators";

export async function uniqueSlug(table: "sermons" | "series" | "presenters" | "churches", base: string, excludeId?: string) {
  const map = { sermons, series, presenters, churches } as const;
  const target = map[table];
  const root = slugify(base) || "item";
  let slug = root;
  for (let i = 2; i < 50; i++) {
    const [existing] = await db
      .select({ id: target.id })
      .from(target)
      .where(excludeId ? and(eq(target.slug, slug), ne(target.id, excludeId)) : eq(target.slug, slug))
      .limit(1);
    if (!existing) return slug;
    slug = `${root}-${i}`;
  }
  return `${root}-${Date.now()}`;
}

export async function syncSermonRelations(
  sermonId: string,
  input: Partial<Pick<SermonInput, "categoryIds" | "bibleReferenceIds" | "seriesId" | "episodeNumber">>,
) {
  if (input.categoryIds) {
    await db.delete(sermonCategories).where(eq(sermonCategories.sermonId, sermonId));
    if (input.categoryIds.length) {
      await db
        .insert(sermonCategories)
        .values(input.categoryIds.map((categoryId) => ({ sermonId, categoryId })))
        .onConflictDoNothing();
    }
  }
  if (input.bibleReferenceIds) {
    await db.delete(sermonBibleReferences).where(eq(sermonBibleReferences.sermonId, sermonId));
    if (input.bibleReferenceIds.length) {
      await db
        .insert(sermonBibleReferences)
        .values(input.bibleReferenceIds.map((referenceId) => ({ sermonId, referenceId })))
        .onConflictDoNothing();
    }
  }
  if (input.seriesId !== undefined) {
    await db.delete(seriesEpisodes).where(eq(seriesEpisodes.sermonId, sermonId));
    if (input.seriesId && input.episodeNumber) {
      await db
        .insert(seriesEpisodes)
        .values({ seriesId: input.seriesId, sermonId, episodeNumber: input.episodeNumber })
        .onConflictDoNothing();
    }
  }
}

export async function getAdminLists() {
  const [sermonRows, presenterRows, churchRows, seriesRows, categoryRows, userRows, reportRows, mediaRows] = await Promise.all([
    db.select().from(sermons).orderBy(desc(sermons.createdAt)).limit(200),
    db.select().from(presenters).orderBy(presenters.name).limit(200),
    db.select().from(churches).orderBy(churches.name).limit(200),
    db.select().from(series).orderBy(desc(series.createdAt)).limit(200),
    db.select().from(categories).orderBy(categories.sortOrder, categories.name),
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        isPresenter: users.isPresenter,
        isSuspended: users.isSuspended,
        username: users.username,
        churchAffiliation: users.churchAffiliation,
        country: users.country,
        location: users.location,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt))
      .limit(200),
    db.select().from(reports).orderBy(desc(reports.createdAt)).limit(100),
    db.select().from(mediaAssets).orderBy(desc(mediaAssets.createdAt)).limit(100),
  ]);
  return { sermonRows, presenterRows, churchRows, seriesRows, categoryRows, userRows, reportRows, mediaRows };
}
