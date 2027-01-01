import { desc, eq, ilike, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  auditLogs,
  bibleReferences,
  bookmarks,
  categories,
  churches,
  churchMembers,
  comments,
  likes,
  listeningProgress,
  mediaAssets,
  playEvents,
  presenters,
  reports,
  series,
  sermons,
  users,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { atLeast, canManageAnyChurch, canManageChurch, canModerate } from "@/lib/permissions";
import { churchSchema, presenterSchema, seriesSchema, sermonSchema } from "@/lib/validators";
import { getAdminLists, syncSermonRelations, uniqueSlug } from "@/lib/admin-service";
import { audit } from "@/lib/audit";
import { slugify } from "@/lib/utils";
import { clientIp, jsonError, jsonOk, parseJson, requireRateLimit } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const categoryCreateSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(400).default(""),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

export async function GET(request: Request, { params }: { params: Promise<{ resource: string }> }) {
  const { resource } = await params;
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to continue", 401);
  if (!canModerate(user) && !canManageAnyChurch(user)) return jsonError("Forbidden", 403);

  if (resource === "stats" || resource === "overview") {
    const [lists, refRows, playRows, bookmarkRows, likeRows, progressRows, logRows] = await Promise.all([
      getAdminLists(),
      db.select({ id: bibleReferences.id }).from(bibleReferences),
      db.select({ id: playEvents.id }).from(playEvents),
      db.select({ id: bookmarks.sermonId }).from(bookmarks),
      db.select({ id: likes.sermonId }).from(likes),
      db.select({ id: listeningProgress.id }).from(listeningProgress),
      db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(15),
    ]);
    return jsonOk({
      counts: {
        sermons: lists.sermonRows.length,
        published: lists.sermonRows.filter((s) => s.status === "published").length,
        drafts: lists.sermonRows.filter((s) => s.status === "draft").length,
        pendingReview: lists.sermonRows.filter((s) => s.status === "pending_review").length,
        changesRequested: lists.sermonRows.filter((s) => s.status === "changes_requested").length,
        rejected: lists.sermonRows.filter((s) => s.status === "rejected").length,
        presenters: lists.presenterRows.length,
        churches: lists.churchRows.length,
        series: lists.seriesRows.length,
        users: lists.userRows.length,
        openReports: lists.reportRows.filter((r) => r.status === "open" || r.status === "reviewing").length,
        mediaAssets: lists.mediaRows.length,
        bibleReferences: refRows.length,
        playEvents: playRows.length,
        bookmarks: bookmarkRows.length,
        likes: likeRows.length,
        listeningProgress: progressRows.length,
      },
      recentAudit: user.role === "super_admin" ? logRows : [],
      lists: atLeast(user, "admin") ? lists : { ...lists, userRows: [] },
    });
  }

  if (resource === "sermons") {
    const query = new URL(request.url).searchParams.get("search")?.trim();
    if (!query) return jsonOk(await db.select().from(sermons).orderBy(desc(sermons.createdAt)).limit(200));
    const pattern = `%${query}%`;
    const rows = await db
      .select({ sermon: sermons })
      .from(sermons)
      .leftJoin(presenters, eq(sermons.presenterId, presenters.id))
      .where(or(ilike(sermons.title, pattern), ilike(presenters.name, pattern), sql`to_char(${sermons.sermonDate}, 'YYYY-MM-DD') ilike ${pattern}`))
      .orderBy(desc(sermons.createdAt))
      .limit(200);
    return jsonOk(rows.map(({ sermon }) => sermon));
  }
  if (resource === "presenters") return jsonOk(await db.select().from(presenters).orderBy(presenters.name).limit(200));
  if (resource === "churches") return jsonOk(await db.select().from(churches).orderBy(churches.name).limit(200));
  if (resource === "series") return jsonOk(await db.select().from(series).orderBy(desc(series.createdAt)).limit(200));
  if (resource === "categories") return jsonOk(await db.select().from(categories).orderBy(categories.sortOrder, categories.name));
  if (resource === "bible-references") return jsonOk(await db.select().from(bibleReferences).orderBy(bibleReferences.book, bibleReferences.chapter, bibleReferences.verseStart).limit(500));
  if (resource === "media") {
    if (!atLeast(user, "admin")) return jsonError("Forbidden", 403);
    return jsonOk(await db.select().from(mediaAssets).orderBy(desc(mediaAssets.createdAt)).limit(200));
  }
  if (resource === "users") {
    if (!atLeast(user, "admin")) return jsonError("Forbidden", 403);
    const rows = await db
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
      .limit(200);
    return jsonOk(rows);
  }
  if (resource === "reports") {
    if (!canModerate(user)) return jsonError("Forbidden", 403);
    const [rep, com] = await Promise.all([
      db.select().from(reports).orderBy(desc(reports.createdAt)).limit(100),
      db.select().from(comments).orderBy(desc(comments.createdAt)).limit(100),
    ]);
    return jsonOk({ reports: rep, comments: com });
  }
  if (resource === "audit-logs") {
    if (user.role !== "super_admin") return jsonError("Forbidden", 403);
    return jsonOk(await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(200));
  }
  return jsonError("Unknown resource", 404);
}

export async function POST(request: Request, { params }: { params: Promise<{ resource: string }> }) {
  const { resource } = await params;
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to continue", 401);
  if (!canManageAnyChurch(user)) return jsonError("Forbidden", 403);
  const limited = requireRateLimit(request, `admin-create:${user.id}`, 60, 10 * 60_000);
  if (limited) return limited;
  const body = await parseJson(request);
  if (!body) return jsonError("Invalid JSON body", 400);

  if (resource === "sermons") {
    const parsed = sermonSchema.safeParse(body);
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Invalid sermon", 400);
    const input = parsed.data;
    if (!(await canManageChurch(user))) return jsonError("You cannot publish for this church", 403);
    const status = input.status;
    const slug = await uniqueSlug("sermons", input.slug || input.title);
    const [created] = await db
      .insert(sermons)
      .values({
        title: input.title,
        slug,
        description: input.description,
        presenterId: input.presenterId ?? null,
        churchId: input.churchId ?? null,
        venue: input.venue ?? null,
        sermonDate: input.sermonDate ?? null,
        publishedAt: status === "published" ? (input.publishedAt ? new Date(input.publishedAt) : new Date()) : null,
        language: input.language,
        coverAssetId: input.coverAssetId ?? null,
        audioAssetId: input.audioAssetId ?? null,
        videoAssetId: input.videoAssetId ?? null,
        durationSeconds: input.durationSeconds,
        status,
        allowDownload: input.allowDownload,
        distributionLicense: input.distributionLicense,
        createdBy: user.id,
      })
      .returning();
    await syncSermonRelations(created.id, input);
    await audit(user, "sermon.create", "sermon", created.id, { title: input.title, status }, clientIp(request));
    return jsonOk(created, 201);
  }

  if (resource === "presenters") {
    const parsed = presenterSchema.safeParse(body);
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Invalid presenter", 400);
    if (!(await canManageChurch(user))) return jsonError("Forbidden for this church", 403);
    const slug = await uniqueSlug("presenters", parsed.data.name);
    const [created] = await db.insert(presenters).values({ ...parsed.data, slug }).returning();
    await audit(user, "presenter.create", "presenter", created.id, { name: created.name }, clientIp(request));
    return jsonOk(created, 201);
  }

  if (resource === "churches") {
    if (!atLeast(user, "admin")) return jsonError("Only administrators can create churches", 403);
    const parsed = churchSchema.safeParse(body);
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Invalid church", 400);
    const slug = await uniqueSlug("churches", parsed.data.name);
    const [created] = await db.insert(churches).values({ ...parsed.data, slug, createdBy: user.id }).returning();
    await db.insert(churchMembers).values({ userId: user.id, churchId: created.id, role: "admin" }).onConflictDoNothing();
    await audit(user, "church.create", "church", created.id, { name: created.name }, clientIp(request));
    return jsonOk(created, 201);
  }

  if (resource === "series") {
    const parsed = seriesSchema.safeParse(body);
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Invalid series", 400);
    if (!(await canManageChurch(user))) return jsonError("Forbidden for this church", 403);
    const slug = await uniqueSlug("series", parsed.data.title);
    const [created] = await db.insert(series).values({ ...parsed.data, slug, creatorId: user.id }).returning();
    await audit(user, "series.create", "series", created.id, { title: created.title }, clientIp(request));
    return jsonOk(created, 201);
  }

  if (resource === "categories") {
    if (!canModerate(user)) return jsonError("Forbidden", 403);
    const parsed = categoryCreateSchema.safeParse(body);
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Invalid category", 400);
    const [created] = await db
      .insert(categories)
      .values({ ...parsed.data, slug: slugify(parsed.data.name) })
      .returning();
    await audit(user, "category.create", "category", created.id, { name: created.name }, clientIp(request));
    return jsonOk(created, 201);
  }

  return jsonError("Unknown or non-creatable resource", 404);
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ resource: string }> }) {
  void params;
  return jsonError("Use /api/admin/[resource]/[id] for deletions", 405);
}
