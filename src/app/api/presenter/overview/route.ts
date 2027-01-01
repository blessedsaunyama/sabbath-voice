import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { bibleReferences, categories, churches, mediaAssets, playEvents, presenters, series, sermons } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { canAccessPresenterDashboard } from "@/lib/permissions";
import { jsonError, jsonOk } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to continue", 401);
  if (!canAccessPresenterDashboard(user)) return jsonError("Presenter access required", 403);

  const [presenter] = user.presenterId
    ? await db.select().from(presenters).where(eq(presenters.id, user.presenterId)).limit(1)
    : await db.select().from(presenters).where(eq(presenters.userId, user.id)).limit(1);

  const sermonRows = presenter
    ? await db.select().from(sermons).where(eq(sermons.presenterId, presenter.id)).orderBy(desc(sermons.createdAt)).limit(300)
    : await db.select().from(sermons).where(eq(sermons.createdBy, user.id)).orderBy(desc(sermons.createdAt)).limit(300);

  const sermonIds = sermonRows.map((s) => s.id);
  const plays = sermonIds.length
    ? await db.select({ id: playEvents.id }).from(playEvents).where(inArray(playEvents.sermonId, sermonIds))
    : [];

  const [seriesRows, churchRows, categoryRows, refRows, mediaRows] = await Promise.all([
    db.select().from(series).where(eq(series.creatorId, user.id)).orderBy(desc(series.createdAt)).limit(200),
    db.select({ id: churches.id, name: churches.name }).from(churches).orderBy(churches.name).limit(300),
    db.select().from(categories).orderBy(categories.sortOrder, categories.name),
    db.select().from(bibleReferences).orderBy(bibleReferences.book, bibleReferences.chapter, bibleReferences.verseStart).limit(500),
    db.select().from(mediaAssets).where(eq(mediaAssets.uploadedBy, user.id)).orderBy(desc(mediaAssets.createdAt)).limit(200),
  ]);

  const counts = {
    total: sermonRows.length,
    published: sermonRows.filter((s) => s.status === "published").length,
    pending: sermonRows.filter((s) => s.status === "pending_review").length,
    drafts: sermonRows.filter((s) => s.status === "draft").length,
    changesRequested: sermonRows.filter((s) => s.status === "changes_requested").length,
    rejected: sermonRows.filter((s) => s.status === "rejected").length,
    series: seriesRows.length,
    plays: plays.length,
    totalViews: sermonRows.reduce((n, s) => n + (s.viewCount || 0), 0),
    totalPlays: sermonRows.reduce((n, s) => n + (s.playCount || 0), 0),
  };

  return jsonOk({
    presenter,
    counts,
    sermons: sermonRows,
    series: seriesRows,
    churches: churchRows,
    categories: categoryRows,
    bibleReferences: refRows,
    media: mediaRows,
  });
}
