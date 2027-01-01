import { and, asc, desc, eq, gte, ilike, inArray, lte, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  bibleReferences,
  bookmarks,
  categories,
  churches,
  likes,
  listeningProgress,
  mediaAssets,
  playEvents,
  playlists,
  presenters,
  series,
  seriesEpisodes,
  sermonBibleReferences,
  sermonCategories,
  sermons,
  users,
  type SermonStatus,
} from "@/db/schema";
import { assetSrc, mediaUrls } from "@/lib/media-url";

export const PUBLISHED = eq(sermons.status, "published");

export type SermonCard = {
  id: string;
  title: string;
  slug: string;
  description: string;
  language: string;
  durationSeconds: number;
  sermonDate: string | null;
  publishedAt: Date | null;
  viewCount: number;
  playCount: number;
  likeCount: number;
  coverUrl: string | null;
  audioUrl: string | null;
  allowDownload: boolean;
  presenter: { id: string; name: string; slug: string; title: string; photoUrl: string | null } | null;
  church: { id: string; name: string; slug: string; logoUrl: string | null } | null;
  series: { id: string; title: string; slug: string } | null;
  categories: { id: string; name: string; slug: string }[];
  bibleReferences: { id: string; label: string }[];
  episodeNumber: number | null;
};

export async function getSermonCards(opts: {
  where?: SQL;
  sort?: "newest" | "oldest" | "popular";
  limit?: number;
  offset?: number;
}): Promise<SermonCard[]> {
  const { where, sort = "newest", limit = 24, offset = 0 } = opts;
  const orderBy =
    sort === "popular"
      ? [desc(sermons.playCount), desc(sermons.publishedAt)]
      : sort === "oldest"
        ? [asc(sermons.publishedAt), asc(sermons.title)]
        : [desc(sermons.publishedAt), desc(sermons.createdAt)];

  const rows = await db
    .select({
      id: sermons.id,
      title: sermons.title,
      slug: sermons.slug,
      description: sermons.description,
      language: sermons.language,
      durationSeconds: sermons.durationSeconds,
      sermonDate: sermons.sermonDate,
      publishedAt: sermons.publishedAt,
      viewCount: sermons.viewCount,
      playCount: sermons.playCount,
      likeCount: sermons.likeCount,
      allowDownload: sermons.allowDownload,
      coverId: sermons.coverAssetId,
      audioId: sermons.audioAssetId,
      presenterId: presenters.id,
      presenterName: presenters.name,
      presenterSlug: presenters.slug,
      presenterTitle: presenters.title,
      presenterPhotoId: presenters.photoAssetId,
      churchId: churches.id,
      churchName: churches.name,
      churchSlug: churches.slug,
      churchLogoId: churches.logoAssetId,
      seriesId: series.id,
      seriesTitle: series.title,
      seriesSlug: series.slug,
      episodeNumber: seriesEpisodes.episodeNumber,
    })
    .from(sermons)
    .leftJoin(presenters, eq(sermons.presenterId, presenters.id))
    .leftJoin(churches, eq(sermons.churchId, churches.id))
    .leftJoin(seriesEpisodes, eq(seriesEpisodes.sermonId, sermons.id))
    .leftJoin(series, eq(seriesEpisodes.seriesId, series.id))
    .where(where ? and(PUBLISHED, where) : PUBLISHED)
    .orderBy(...orderBy)
    .limit(limit)
    .offset(offset);

  if (rows.length === 0) return [];

  const ids = rows.map((r) => r.id);
  const [catRows, refRows] = await Promise.all([
    db
      .select({ sermonId: sermonCategories.sermonId, id: categories.id, name: categories.name, slug: categories.slug })
      .from(sermonCategories)
      .innerJoin(categories, eq(sermonCategories.categoryId, categories.id))
      .where(inArray(sermonCategories.sermonId, ids)),
    db
      .select({ sermonId: sermonBibleReferences.sermonId, id: bibleReferences.id, label: bibleReferences.label })
      .from(sermonBibleReferences)
      .innerJoin(bibleReferences, eq(sermonBibleReferences.referenceId, bibleReferences.id))
      .where(inArray(sermonBibleReferences.sermonId, ids)),
  ]);

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    slug: r.slug,
    description: r.description,
    language: r.language,
    durationSeconds: r.durationSeconds,
    sermonDate: r.sermonDate,
    publishedAt: r.publishedAt,
    viewCount: r.viewCount,
    playCount: r.playCount,
    likeCount: r.likeCount,
    allowDownload: r.allowDownload,
    coverUrl: assetSrc(r.coverId),
    audioUrl: assetSrc(r.audioId),
    presenter: r.presenterId
      ? {
          id: r.presenterId,
          name: r.presenterName ?? "",
          slug: r.presenterSlug ?? "",
          title: r.presenterTitle ?? "",
          photoUrl: assetSrc(r.presenterPhotoId),
        }
      : null,
    church: r.churchId
      ? { id: r.churchId, name: r.churchName ?? "", slug: r.churchSlug ?? "", logoUrl: assetSrc(r.churchLogoId) }
      : null,
    series: r.seriesId ? { id: r.seriesId, title: r.seriesTitle ?? "", slug: r.seriesSlug ?? "" } : null,
    categories: catRows.filter((c) => c.sermonId === r.id).map(({ id, name, slug }) => ({ id, name, slug })),
    bibleReferences: refRows.filter((b) => b.sermonId === r.id).map(({ id, label }) => ({ id, label })),
    episodeNumber: r.episodeNumber,
  }));
}

export type SermonFilterInput = {
  q?: string;
  category?: string;
  language?: string;
  presenter?: string;
  church?: string;
  seriesSlug?: string;
  bible?: string;
  from?: string;
  to?: string;
  sort?: "newest" | "oldest" | "popular";
  page?: number;
  pageSize?: number;
  status?: SermonStatus;
};

export async function searchSermons(input: SermonFilterInput) {
  const page = Math.max(1, Math.min(1000, input.page ?? 1));
  const pageSize = Math.max(1, Math.min(48, input.pageSize ?? 18));
  const conditions: SQL[] = [];
  const statusCondition = input.status ? eq(sermons.status, input.status) : PUBLISHED;
  conditions.push(statusCondition);

  const q = input.q?.trim();
  if (q) {
    // PostgreSQL full-text search over generated tsvector + partial matching on related names.
    const tsQuery = sql`websearch_to_tsquery('simple', ${q})`;
    const fts = sql`${sermons.searchVector} @@ ${tsQuery}`;
    const like = `%${q}%`;
    conditions.push(
      or(
        fts,
        ilike(sermons.title, like),
        ilike(sermons.description, like),
        sql`exists (select 1 from ${presenters} p where p.id = ${sermons.presenterId} and (p.name ilike ${like} or p.biography ilike ${like}))`,
        sql`exists (select 1 from ${churches} c where c.id = ${sermons.churchId} and c.name ilike ${like})`,
        sql`exists (select 1 from ${seriesEpisodes} se join ${series} s on s.id = se.series_id where se.sermon_id = ${sermons.id} and s.title ilike ${like})`,
        sql`exists (select 1 from ${sermonCategories} sc join ${categories} cat on cat.id = sc.category_id where sc.sermon_id = ${sermons.id} and cat.name ilike ${like})`,
        sql`exists (select 1 from ${sermonBibleReferences} sbr join ${bibleReferences} br on br.id = sbr.reference_id where sbr.sermon_id = ${sermons.id} and br.label ilike ${like})`,
      )!,
    );
  }
  if (input.category) {
    conditions.push(
      sql`exists (select 1 from ${sermonCategories} sc join ${categories} c on c.id = sc.category_id where sc.sermon_id = ${sermons.id} and c.slug = ${input.category})`,
    );
  }
  if (input.language) conditions.push(eq(sermons.language, input.language));
  if (input.presenter) {
    conditions.push(
      sql`exists (select 1 from ${presenters} p where p.id = ${sermons.presenterId} and p.slug = ${input.presenter})`,
    );
  }
  if (input.church) {
    conditions.push(
      sql`exists (select 1 from ${churches} c where c.id = ${sermons.churchId} and c.slug = ${input.church})`,
    );
  }
  if (input.seriesSlug) {
    conditions.push(
      sql`exists (select 1 from ${seriesEpisodes} se join ${series} s on s.id = se.series_id where se.sermon_id = ${sermons.id} and s.slug = ${input.seriesSlug})`,
    );
  }
  if (input.bible) {
    conditions.push(
      sql`exists (select 1 from ${sermonBibleReferences} sbr join ${bibleReferences} br on br.id = sbr.reference_id where sbr.sermon_id = ${sermons.id} and br.label ilike ${`%${input.bible}%`})`,
    );
  }
  if (input.from) {
    const d = new Date(input.from);
    if (!Number.isNaN(d.getTime())) conditions.push(gte(sermons.publishedAt, d));
  }
  if (input.to) {
    const d = new Date(input.to);
    if (!Number.isNaN(d.getTime())) conditions.push(lte(sermons.publishedAt, d));
  }

  const where = and(...conditions);
  const [countRow] = await db.select({ total: sql<number>`count(*)::int` }).from(sermons).where(where);
  const items = await getSermonCards({
    where,
    sort: input.sort,
    limit: pageSize,
    offset: (page - 1) * pageSize,
  });
  return { items, total: countRow?.total ?? 0, page, pageSize, pages: Math.ceil((countRow?.total ?? 0) / pageSize) };
}

async function getAssetById(id: string | null | undefined) {
  if (!id) return null;
  const [asset] = await db.select().from(mediaAssets).where(eq(mediaAssets.id, id)).limit(1);
  return asset ?? null;
}

export async function getSermonBySlug(slug: string) {
  const [row] = await db
    .select({ sermon: sermons, presenter: presenters, church: churches })
    .from(sermons)
    .leftJoin(presenters, eq(sermons.presenterId, presenters.id))
    .leftJoin(churches, eq(sermons.churchId, churches.id))
    .where(and(eq(sermons.slug, slug), PUBLISHED))
    .limit(1);
  if (!row) return null;

  const [coverRow, audioRow, videoRow, catRows, refRows, epRows] = await Promise.all([
    getAssetById(row.sermon.coverAssetId),
    getAssetById(row.sermon.audioAssetId),
    getAssetById(row.sermon.videoAssetId),
    db
      .select({ id: categories.id, name: categories.name, slug: categories.slug })
      .from(sermonCategories)
      .innerJoin(categories, eq(sermonCategories.categoryId, categories.id))
      .where(eq(sermonCategories.sermonId, row.sermon.id)),
    db
      .select({ id: bibleReferences.id, label: bibleReferences.label, book: bibleReferences.book })
      .from(sermonBibleReferences)
      .innerJoin(bibleReferences, eq(sermonBibleReferences.referenceId, bibleReferences.id))
      .where(eq(sermonBibleReferences.sermonId, row.sermon.id)),
    db
      .select({ seriesId: series.id, seriesTitle: series.title, seriesSlug: series.slug, episodeNumber: seriesEpisodes.episodeNumber })
      .from(seriesEpisodes)
      .innerJoin(series, eq(seriesEpisodes.seriesId, series.id))
      .where(eq(seriesEpisodes.sermonId, row.sermon.id)),
  ]);

  return {
    ...row.sermon,
    presenter: row.presenter,
    church: row.church,
    cover: mediaUrls(coverRow),
    audio: mediaUrls(audioRow),
    video: mediaUrls(videoRow),
    coverUrl: assetSrc(coverRow?.id),
    categories: catRows,
    bibleReferences: refRows,
    seriesMemberships: epRows,
  };
}

export async function getContinueListening(userId: string, limit = 8): Promise<Array<{ sermon: SermonCard; positionSeconds: number; durationSeconds: number; lastPlayedAt: Date }>> {
  const rows = await db
    .select({ progress: listeningProgress })
    .from(listeningProgress)
    .innerJoin(sermons, eq(listeningProgress.sermonId, sermons.id))
    .where(and(eq(listeningProgress.userId, userId), eq(sermons.status, "published"), eq(listeningProgress.completed, false)))
    .orderBy(desc(listeningProgress.lastPlayedAt))
    .limit(limit);
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.progress.sermonId);
  const cards = await getSermonCards({ where: inArray(sermons.id, ids), limit: ids.length });
  const byId = new Map(cards.map((c) => [c.id, c]));
  return rows
    .map((r) => ({
      sermon: byId.get(r.progress.sermonId),
      positionSeconds: r.progress.positionSeconds,
      durationSeconds: r.progress.durationSeconds,
      lastPlayedAt: r.progress.lastPlayedAt,
    }))
    .filter((r): r is { sermon: SermonCard; positionSeconds: number; durationSeconds: number; lastPlayedAt: Date } => Boolean(r.sermon));
}

export async function getLibrary(userId: string) {
  const [saved, history, liked, playlistRows] = await Promise.all([
    db
      .select({ sermonId: bookmarks.sermonId, createdAt: bookmarks.createdAt })
      .from(bookmarks)
      .where(eq(bookmarks.userId, userId))
      .orderBy(desc(bookmarks.createdAt))
      .limit(60),
    db
      .select({ progress: listeningProgress })
      .from(listeningProgress)
      .where(eq(listeningProgress.userId, userId))
      .orderBy(desc(listeningProgress.lastPlayedAt))
      .limit(60),
    db.select({ sermonId: likes.sermonId }).from(likes).where(eq(likes.userId, userId)).limit(60),
    db.select().from(playlists).where(eq(playlists.userId, userId)),
  ]);

  const allIds = [...new Set([...saved.map((r) => r.sermonId), ...history.map((r) => r.progress.sermonId), ...liked.map((r) => r.sermonId)])];
  const cards = allIds.length ? await getSermonCards({ where: inArray(sermons.id, allIds), limit: allIds.length }) : [];
  const byId = new Map(cards.map((c) => [c.id, c]));
  return {
    bookmarks: saved.map((s) => byId.get(s.sermonId)).filter(Boolean),
    history: history.map((h) => ({ sermon: byId.get(h.progress.sermonId), ...h.progress })).filter((x) => x.sermon),
    liked: liked.map((l) => byId.get(l.sermonId)).filter(Boolean),
    playlists: playlistRows,
  };
}

export async function getHomeData(userId: string | null) {
  const [recent, popular, categoryList, presenterList, churchList, seriesList, languages, continueListening] =
    await Promise.all([
      getSermonCards({ sort: "newest", limit: 8 }),
      getSermonCards({ sort: "popular", limit: 6 }),
      db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.name)),
      db
        .select({
          id: presenters.id,
          name: presenters.name,
          slug: presenters.slug,
          title: presenters.title,
          photoAssetId: presenters.photoAssetId,
          churchName: churches.name,
          sermonCount: sql<number>`(select count(*)::int from ${sermons} where ${sermons.presenterId} = ${presenters.id} and ${sermons.status} = 'published')`,
        })
        .from(presenters)
        .leftJoin(churches, eq(presenters.churchId, churches.id))
        .orderBy(desc(sql`(select count(*) from ${sermons} where ${sermons.presenterId} = ${presenters.id} and ${sermons.status} = 'published')`))
        .limit(6),
      db
        .select({
          id: churches.id,
          name: churches.name,
          slug: churches.slug,
          city: churches.city,
          logoAssetId: churches.logoAssetId,
        })
        .from(churches)
        .orderBy(desc(churches.createdAt))
        .limit(6),
      db
        .select({
          id: series.id,
          title: series.title,
          slug: series.slug,
          description: series.description,
          coverAssetId: series.coverAssetId,
          churchName: churches.name,
          episodeCount: sql<number>`(select count(*)::int from ${seriesEpisodes} where ${seriesEpisodes.seriesId} = ${series.id})`,
        })
        .from(series)
        .leftJoin(churches, eq(series.churchId, churches.id))
        .orderBy(desc(series.createdAt))
        .limit(6),
      db
        .select({ language: sermons.language, count: sql<number>`count(*)::int` })
        .from(sermons)
        .where(PUBLISHED)
        .groupBy(sermons.language)
        .orderBy(desc(sql`count(*)`)),
      userId ? getContinueListening(userId, 6) : Promise.resolve([]),
    ]);

  return {
    recent,
    popular,
    categories: categoryList,
    presenters: presenterList.map((p) => ({ ...p, photoUrl: assetSrc(p.photoAssetId) })),
    churches: churchList.map((c) => ({ ...c, logoUrl: assetSrc(c.logoAssetId) })),
    series: seriesList.map((s) => ({ ...s, coverUrl: assetSrc(s.coverAssetId) })),
    languages,
    continueListening,
  };
}

export async function getSeriesList() {
  return db
    .select({
      id: series.id,
      title: series.title,
      slug: series.slug,
      description: series.description,
      coverAssetId: series.coverAssetId,
      churchName: churches.name,
      episodeCount: sql<number>`(select count(*)::int from ${seriesEpisodes} where ${seriesEpisodes.seriesId} = ${series.id})`,
      createdAt: series.createdAt,
    })
    .from(series)
    .leftJoin(churches, eq(series.churchId, churches.id))
    .orderBy(desc(series.createdAt));
}

export async function getSeriesBySlug(slug: string) {
  const [row] = await db
    .select({ series, church: churches })
    .from(series)
    .leftJoin(churches, eq(series.churchId, churches.id))
    .where(eq(series.slug, slug))
    .limit(1);
  if (!row) return null;
  const episodes = await db
    .select({ episodeNumber: seriesEpisodes.episodeNumber, sermonId: sermons.id })
    .from(seriesEpisodes)
    .innerJoin(sermons, eq(sermons.id, seriesEpisodes.sermonId))
    .where(and(eq(seriesEpisodes.seriesId, row.series.id), PUBLISHED))
    .orderBy(asc(seriesEpisodes.episodeNumber));
  const cards = episodes.length
    ? await getSermonCards({ where: inArray(sermons.id, episodes.map((e) => e.sermonId)), limit: episodes.length })
    : [];
  const byId = new Map(cards.map((c) => [c.id, c]));
  return {
    ...row.series,
    coverUrl: assetSrc(row.series.coverAssetId),
    church: row.church,
    episodes: episodes
      .map((e) => ({ episodeNumber: e.episodeNumber, sermon: byId.get(e.sermonId) }))
      .filter((e): e is { episodeNumber: number; sermon: SermonCard } => Boolean(e.sermon)),
  };
}

export async function getPresenterBySlug(slug: string) {
  const [row] = await db
    .select({ presenter: presenters, church: churches, user: users })
    .from(presenters)
    .leftJoin(churches, eq(presenters.churchId, churches.id))
    .leftJoin(users, eq(presenters.userId, users.id))
    .where(eq(presenters.slug, slug))
    .limit(1);
  if (!row) return null;
  const sermonCards = await getSermonCards({ where: eq(sermons.presenterId, row.presenter.id), limit: 48 });
  const participatedSeries = await db
    .selectDistinct({ id: series.id, title: series.title, slug: series.slug, description: series.description })
    .from(seriesEpisodes)
    .innerJoin(sermons, eq(sermons.id, seriesEpisodes.sermonId))
    .innerJoin(series, eq(series.id, seriesEpisodes.seriesId))
    .where(and(eq(sermons.presenterId, row.presenter.id), PUBLISHED));

  // Merge linked user profile (privacy-aware). User profile is source of truth when linked.
  const u = row.user;
  const vis = (u?.profileVisibility as any) || {};
  const show = (k: string, def = true) => (vis[k] === undefined ? def : Boolean(vis[k]));
  const mergedName = u?.name || row.presenter.name;
  const mergedBio = u ? (show("bio") ? (u.bio || row.presenter.biography) : row.presenter.biography) : row.presenter.biography;
  const mergedChurchName = u ? (show("churchAffiliation") ? (u.churchAffiliation || row.presenter.churchName) : row.presenter.churchName) : row.presenter.churchName;
  const mergedLocation = u ? (show("location") ? (u.location || "") : "") : "";
  const mergedCountry = u ? (show("country") ? (u.country || "") : "") : "";
  const mergedPhone = u ? (show("phone") ? (u.phone || null) : null) : null;
  const mergedEmail = u ? (show("email") ? (u.email || null) : null) : null;
  const mergedPhoto = u?.image || assetSrc(row.presenter.photoAssetId);

  return {
    ...row.presenter,
    name: mergedName,
    biography: mergedBio,
    churchName: mergedChurchName,
    photoUrl: mergedPhoto,
    church: row.church,
    sermons: sermonCards,
    series: participatedSeries,
    publicLocation: [mergedLocation, mergedCountry].filter(Boolean).join(", ") || null,
    publicPhone: mergedPhone,
    publicEmail: mergedEmail,
  };
}

export async function getChurchBySlug(slug: string) {
  const [row] = await db.select().from(churches).where(eq(churches.slug, slug)).limit(1);
  if (!row) return null;
  const [churchPresenters, churchSermons, churchSeries] = await Promise.all([
    db.select().from(presenters).where(eq(presenters.churchId, row.id)),
    getSermonCards({ where: eq(sermons.churchId, row.id), limit: 48 }),
    db.select().from(series).where(eq(series.churchId, row.id)),
  ]);
  return {
    ...row,
    logoUrl: assetSrc(row.logoAssetId),
    presenters: churchPresenters.map((p) => ({ ...p, photoUrl: assetSrc(p.photoAssetId) })),
    sermons: churchSermons,
    series: churchSeries.map((s) => ({ ...s, coverUrl: assetSrc(s.coverAssetId) })),
  };
}
