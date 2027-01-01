import { and, eq, ne, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  auditLogs,
  categories,
  churches,
  comments,
  mediaAssets,
  presenters,
  reports,
  series,
  seriesEpisodes,
  sermonBibleReferences,
  sermonCategories,
  sermons,
  users,
  type UserRole,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { atLeast, canManageChurch, canManageSermon, canModerate, canManageAnyChurch } from "@/lib/permissions";
import { churchSchema, presenterSchema, seriesSchema, sermonSchema } from "@/lib/validators";
import { syncSermonRelations, uniqueSlug } from "@/lib/admin-service";
import { getStorageProvider } from "@/lib/storage";
import { audit } from "@/lib/audit";
import { clientIp, isUuid, jsonError, jsonOk, parseJson, requireRateLimit } from "@/lib/api";
import { sendTransactionalEmail, sermonChangesRequestedEmail, sermonPublishedEmail, sermonRejectedEmail } from "@/lib/email";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ resource: string; id: string }> };

const roleSchema = z.enum(["super_admin", "admin", "user"]);
const userUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  role: roleSchema.optional(),
  isSuspended: z.boolean().optional(),
});
const reportUpdateSchema = z.object({
  status: z.enum(["open", "reviewing", "resolved", "dismissed"]),
  resolution: z.string().trim().max(1000).optional(),
});
const commentModerationSchema = z.object({ status: z.enum(["pending", "approved", "rejected", "removed"]) });
const seriesOrderSchema = z.object({ episodeOrder: z.array(z.string().uuid()).min(1).max(500) });
const categoryUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(400).optional(),
  sortOrder: z.coerce.number().int().min(0).max(999).optional(),
});

export async function GET(_request: Request, { params }: Ctx) {
  const { resource, id } = await params;
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to continue", 401);
  if (!canModerate(user) && !canManageAnyChurch(user)) return jsonError("Forbidden", 403);
  if (!isUuid(id)) return jsonError("Invalid id", 400);

  if (resource === "sermons") {
    const [row] = await db.select().from(sermons).where(eq(sermons.id, id)).limit(1);
    if (!row) return jsonError("Sermon not found", 404);
    if (!(await canManageSermon(user, row))) return jsonError("Forbidden", 403);
    const [cats, refs, eps] = await Promise.all([
      db.select({ categoryId: sermonCategories.categoryId }).from(sermonCategories).where(eq(sermonCategories.sermonId, id)),
      db.select({ referenceId: sermonBibleReferences.referenceId }).from(sermonBibleReferences).where(eq(sermonBibleReferences.sermonId, id)),
      db.select().from(seriesEpisodes).where(eq(seriesEpisodes.sermonId, id)),
    ]);
    return jsonOk({ ...row, categoryIds: cats.map((c) => c.categoryId), bibleReferenceIds: refs.map((r) => r.referenceId), seriesEpisodes: eps });
  }
  if (resource === "series") {
    const [row] = await db.select().from(series).where(eq(series.id, id)).limit(1);
    if (!row) return jsonError("Series not found", 404);
    if (!(await canManageChurch(user))) return jsonError("Forbidden", 403);
    const episodes = await db.select().from(seriesEpisodes).where(eq(seriesEpisodes.seriesId, id));
    return jsonOk({ ...row, episodes });
  }
  if (resource === "users") {
    if (user.role !== "super_admin") return jsonError("Forbidden", 403);
    const [row] = await db
      .select({ id: users.id, name: users.name, email: users.email, role: users.role, isSuspended: users.isSuspended, createdAt: users.createdAt })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return row ? jsonOk(row) : jsonError("User not found", 404);
  }
  if (resource === "audit-logs") {
    if (user.role !== "super_admin") return jsonError("Forbidden", 403);
    const [row] = await db.select().from(auditLogs).where(eq(auditLogs.id, id)).limit(1);
    return row ? jsonOk(row) : jsonError("Audit log not found", 404);
  }
  return jsonError("Use /api/admin/[resource] for listing this resource", 405);
}

export async function PATCH(request: Request, { params }: Ctx) {
  const { resource, id } = await params;
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to continue", 401);
  if (!isUuid(id)) return jsonError("Invalid id", 400);
  const limited = requireRateLimit(request, `admin-update:${user.id}`, 120, 10 * 60_000);
  if (limited) return limited;
  const body = await parseJson(request);
  if (!body) return jsonError("Invalid JSON body", 400);
  const ip = clientIp(request);

  if (resource === "sermons") {
    const [existing] = await db.select().from(sermons).where(eq(sermons.id, id)).limit(1);
    if (!existing) return jsonError("Sermon not found", 404);
    if (!(await canManageSermon(user, existing))) return jsonError("Forbidden", 403);
    const parsed = sermonSchema.partial().extend({
      reviewNote: z.string().trim().max(2000).optional(),
    }).safeParse(body);
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Invalid sermon", 400);
    const input = parsed.data;
    if (input.churchId !== undefined && !(await canManageChurch(user))) {
      return jsonError("You cannot publish for this church", 403);
    }
    let status = input.status ?? existing.status;
    // Only admins/super admins can publish or make review decisions.
    const reviewStatuses = ["published", "changes_requested", "rejected", "archived"] as const;
    if (reviewStatuses.includes(status as any) && !atLeast(user, "admin")) {
      return jsonError("Only administrators can review or publish sermons", 403);
    }
    if (status === "changes_requested" && !(input.reviewNote || existing.reviewNote)) {
      return jsonError("Please provide an explanation when requesting changes", 400);
    }
    if (status === "rejected" && !(input.reviewNote || existing.reviewNote)) {
      return jsonError("Please provide a reason when rejecting a sermon", 400);
    }

    const slug =
      input.slug || (input.title && input.title !== existing.title ? await uniqueSlug("sermons", input.title, id) : undefined);
    const now = new Date();
    const reviewTouched = status !== existing.status && ["published", "changes_requested", "rejected"].includes(status);
    const [updated] = await db
      .update(sermons)
      .set({
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(slug ? { slug } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.presenterId !== undefined ? { presenterId: input.presenterId } : {}),
        ...(input.churchId !== undefined ? { churchId: input.churchId } : {}),
        ...(input.venue !== undefined ? { venue: input.venue } : {}),
        ...(input.sermonDate !== undefined ? { sermonDate: input.sermonDate } : {}),
        ...(input.publishedAt !== undefined ? { publishedAt: input.publishedAt ? new Date(input.publishedAt) : null } : {}),
        ...(input.language !== undefined ? { language: input.language } : {}),
        ...(input.coverAssetId !== undefined ? { coverAssetId: input.coverAssetId } : {}),
        ...(input.audioAssetId !== undefined ? { audioAssetId: input.audioAssetId } : {}),
        ...(input.videoAssetId !== undefined ? { videoAssetId: input.videoAssetId } : {}),
        ...(input.durationSeconds !== undefined ? { durationSeconds: input.durationSeconds } : {}),
        status,
        ...(status === "published" && !existing.publishedAt ? { publishedAt: now } : {}),
        ...(status !== "published" && input.status && input.status !== "published" ? {} : {}),
        ...(reviewTouched ? { reviewedBy: user.id, reviewedAt: now } : {}),
        ...(input.reviewNote !== undefined ? { reviewNote: input.reviewNote } : {}),
        ...(status === "pending_review" && existing.status !== "pending_review" ? { submittedAt: now } : {}),
        ...(input.allowDownload !== undefined ? { allowDownload: input.allowDownload } : {}),
        ...(input.distributionLicense !== undefined ? { distributionLicense: input.distributionLicense } : {}),
        updatedAt: now,
      })
      .where(eq(sermons.id, id))
      .returning();
    await syncSermonRelations(id, input);
    await audit(user, "sermon.update", "sermon", id, { title: updated.title, status, reviewedBy: reviewTouched ? user.id : undefined }, ip);

    // Notify presenter on review actions.
    if (status !== existing.status && updated.presenterId) {
      const [presenter] = await db.select().from(presenters).where(eq(presenters.id, updated.presenterId)).limit(1);
      const recipient = presenter?.userId
        ? (await db.select({ name: users.name, email: users.email }).from(users).where(eq(users.id, presenter.userId)).limit(1))[0]
        : (presenter?.email ? { name: presenter.name, email: presenter.email } : null);
      if (recipient?.email) {
        const base = process.env.NEXT_PUBLIC_APP_URL || process.env.BETTER_AUTH_URL || "http://localhost:3000";
        const sermonUrl = `${base}/sermons/${updated.slug}`;
        if (status === "published") {
          const e = sermonPublishedEmail(recipient.name, updated.title, sermonUrl);
          await sendTransactionalEmail({ to: { email: recipient.email, name: recipient.name }, subject: e.subject, html: e.html });
        } else if (status === "changes_requested") {
          const e = sermonChangesRequestedEmail(recipient.name, updated.title, updated.reviewNote || "");
          await sendTransactionalEmail({ to: { email: recipient.email, name: recipient.name }, subject: e.subject, html: e.html });
        } else if (status === "rejected") {
          const e = sermonRejectedEmail(recipient.name, updated.title, updated.reviewNote || "");
          await sendTransactionalEmail({ to: { email: recipient.email, name: recipient.name }, subject: e.subject, html: e.html });
        }
      }
    }

    return jsonOk(updated);
  }

  if (resource === "presenters") {
    const [existing] = await db.select().from(presenters).where(eq(presenters.id, id)).limit(1);
    if (!existing) return jsonError("Presenter not found", 404);
    if (!(await canManageChurch(user))) {
      return jsonError("Forbidden", 403);
    }
    const parsed = presenterSchema.partial().safeParse(body);
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Invalid presenter", 400);
    const [updated] = await db
      .update(presenters)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(presenters.id, id))
      .returning();
    await audit(user, "presenter.update", "presenter", id, { name: updated.name }, ip);
    return jsonOk(updated);
  }

  if (resource === "churches") {
    if (user.role !== "super_admin") return jsonError("Forbidden", 403);
    const parsed = churchSchema.partial().safeParse(body);
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Invalid church", 400);
    const [updated] = await db
      .update(churches)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(churches.id, id))
      .returning();
    if (!updated) return jsonError("Church not found", 404);
    await audit(user, "church.update", "church", id, { name: updated.name }, ip);
    return jsonOk(updated);
  }

  if (resource === "series") {
    const [existing] = await db.select().from(series).where(eq(series.id, id)).limit(1);
    if (!existing) return jsonError("Series not found", 404);
    if (!(await canManageChurch(user))) return jsonError("Forbidden", 403);

    if ("episodeOrder" in body) {
      const parsed = seriesOrderSchema.safeParse(body);
      if (!parsed.success) return jsonError("Invalid episode order", 400);
      const episodeIds = parsed.data.episodeOrder;
      const rows = await db.select().from(seriesEpisodes).where(eq(seriesEpisodes.seriesId, id));
      const validIds = new Set(rows.map((r) => r.sermonId));
      if (episodeIds.length !== rows.length || episodeIds.some((sid) => !validIds.has(sid))) {
        return jsonError("Episode order must include every episode in this series exactly once", 400);
      }
      await db.transaction(async (tx) => {
        await tx.delete(seriesEpisodes).where(eq(seriesEpisodes.seriesId, id));
        await tx.insert(seriesEpisodes).values(episodeIds.map((sermonId, index) => ({
          seriesId: id,
          sermonId,
          episodeNumber: index + 1,
        })));
      });
      await audit(user, "series.reorder", "series", id, { count: episodeIds.length }, ip);
      return jsonOk({ ok: true, order: episodeIds });
    }

    const parsed = seriesSchema.partial().safeParse(body);
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Invalid series", 400);
    if (parsed.data.churchId !== undefined && !(await canManageChurch(user))) {
      return jsonError("Forbidden for this church", 403);
    }
    const [updated] = await db
      .update(series)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(series.id, id))
      .returning();
    await audit(user, "series.update", "series", id, { title: updated.title }, ip);
    return jsonOk(updated);
  }

  if (resource === "categories") {
    if (!canModerate(user)) return jsonError("Forbidden", 403);
    const parsed = categoryUpdateSchema.safeParse(body);
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Invalid category", 400);
    const [updated] = await db.update(categories).set(parsed.data).where(eq(categories.id, id)).returning();
    if (!updated) return jsonError("Category not found", 404);
    await audit(user, "category.update", "category", id, { name: updated.name }, ip);
    return jsonOk(updated);
  }

  if (resource === "users") {
    if (user.role !== "super_admin") return jsonError("Forbidden", 403);
    const parsed = userUpdateSchema.safeParse(body);
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Invalid user update", 400);
    const [existing] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    if (!existing) return jsonError("User not found", 404);
    if (parsed.data.role && parsed.data.role !== "user" && !atLeast(user, parsed.data.role as UserRole)) {
      return jsonError("You cannot grant a role higher than your own", 403);
    }
    if (parsed.data.role && existing.role === "super_admin" && parsed.data.role !== "super_admin") {
      const supers = await db.select({ id: users.id }).from(users).where(eq(users.role, "super_admin"));
      if (supers.length <= 1) return jsonError("Cannot demote the last super admin", 400);
    }
    if (parsed.data.isSuspended === true && existing.id === user.id) {
      return jsonError("You cannot suspend your own account", 400);
    }
    const [updated] = await db
      .update(users)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        isSuspended: users.isSuspended,
        createdAt: users.createdAt,
      });
    await audit(user, "user.update", "user", id, parsed.data, ip);
    return jsonOk(updated);
  }

  if (resource === "reports") {
    if (!canModerate(user)) return jsonError("Forbidden", 403);
    const parsed = reportUpdateSchema.safeParse(body);
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Invalid report update", 400);
    const [existing] = await db.select().from(reports).where(eq(reports.id, id)).limit(1);
    if (!existing) return jsonError("Report not found", 404);
    await db.transaction(async (tx) => {
      await tx
        .update(reports)
        .set({ ...parsed.data, reviewedBy: user.id, updatedAt: new Date() })
        .where(eq(reports.id, id));
      if (existing.targetType === "comment" && parsed.data.status === "resolved") {
        await tx
          .update(comments)
          .set({ status: "removed", body: "[removed by admin]", updatedAt: new Date() })
          .where(eq(comments.id, existing.targetId));
      }
    });
    await audit(user, "report.review", "report", id, { status: parsed.data.status, targetType: existing.targetType }, ip);
    return jsonOk({ ok: true, status: parsed.data.status });
  }

  if (resource === "comments") {
    if (!canModerate(user)) return jsonError("Forbidden", 403);
    const parsed = commentModerationSchema.safeParse(body);
    if (!parsed.success) return jsonError("Invalid comment status", 400);
    const [updated] = await db
      .update(comments)
      .set({ status: parsed.data.status, updatedAt: new Date() })
      .where(eq(comments.id, id))
      .returning();
    if (!updated) return jsonError("Comment not found", 404);
    await audit(user, "comment.moderate", "comment", id, { status: parsed.data.status }, ip);
    return jsonOk(updated);
  }

  return jsonError("Unsupported resource for PATCH", 404);
}

export async function DELETE(request: Request, { params }: Ctx) {
  const { resource, id } = await params;
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to continue", 401);
  if (!isUuid(id)) return jsonError("Invalid id", 400);
  const ip = clientIp(request);

  if (resource === "sermons") {
    const [existing] = await db.select().from(sermons).where(eq(sermons.id, id)).limit(1);
    if (!existing) return jsonError("Sermon not found", 404);
    if (!(await canManageSermon(user, existing))) return jsonError("Forbidden", 403);
    if (atLeast(user, "admin")) {
      await db.delete(sermons).where(eq(sermons.id, id));
    } else {
      await db.update(sermons).set({ status: "archived", updatedAt: new Date() }).where(eq(sermons.id, id));
    }
    await audit(user, "sermon.delete", "sermon", id, { title: existing.title, hard: atLeast(user, "admin") }, ip);
    return jsonOk({ ok: true });
  }

  if (resource === "presenters") {
    const [existing] = await db.select().from(presenters).where(eq(presenters.id, id)).limit(1);
    if (!existing) return jsonError("Presenter not found", 404);
    if (!(await canManageChurch(user))) return jsonError("Forbidden", 403);
    await db.delete(presenters).where(eq(presenters.id, id));
    await audit(user, "presenter.delete", "presenter", id, { name: existing.name }, ip);
    return jsonOk({ ok: true });
  }

  if (resource === "churches") {
    if (user.role !== "super_admin") return jsonError("Only super administrators can delete churches", 403);
    await db.delete(churches).where(eq(churches.id, id));
    await audit(user, "church.delete", "church", id, {}, ip);
    return jsonOk({ ok: true });
  }

  if (resource === "series") {
    const [existing] = await db.select().from(series).where(eq(series.id, id)).limit(1);
    if (!existing) return jsonError("Series not found", 404);
    if (!(await canManageChurch(user))) return jsonError("Forbidden", 403);
    await db.delete(series).where(eq(series.id, id));
    await audit(user, "series.delete", "series", id, { title: existing.title }, ip);
    return jsonOk({ ok: true });
  }

  if (resource === "categories") {
    if (!canModerate(user)) return jsonError("Forbidden", 403);
    await db.delete(categories).where(eq(categories.id, id));
    await audit(user, "category.delete", "category", id, {}, ip);
    return jsonOk({ ok: true });
  }

  if (resource === "users") {
    if (user.role !== "super_admin") return jsonError("Only super administrators can delete users", 403);
    if (id === user.id) return jsonError("You cannot delete your own account", 400);
    await db.delete(users).where(eq(users.id, id));
    await audit(user, "user.delete", "user", id, {}, ip);
    return jsonOk({ ok: true });
  }

  if (resource === "reports") {
    if (!canModerate(user)) return jsonError("Forbidden", 403);
    await db.delete(reports).where(eq(reports.id, id));
    await audit(user, "report.delete", "report", id, {}, ip);
    return jsonOk({ ok: true });
  }

  if (resource === "comments") {
    if (!canModerate(user)) return jsonError("Forbidden", 403);
    await db.update(comments).set({ status: "removed", body: "[removed]", updatedAt: new Date() }).where(eq(comments.id, id));
    await audit(user, "comment.remove", "comment", id, {}, ip);
    return jsonOk({ ok: true });
  }

  if (resource === "media") {
    if (!canManageAnyChurch(user)) return jsonError("Forbidden", 403);
    const [asset] = await db.select().from(mediaAssets).where(eq(mediaAssets.id, id)).limit(1);
    if (!asset) return jsonError("Media asset not found", 404);
    if (asset.uploadedBy !== user.id && !atLeast(user, "admin")) return jsonError("Forbidden", 403);
    const [sermonRef, presenterRef, churchRef, seriesRef] = await Promise.all([
      db
        .select({ id: sermons.id })
        .from(sermons)
        .where(or(eq(sermons.coverAssetId, id), eq(sermons.audioAssetId, id), eq(sermons.videoAssetId, id)))
        .limit(1),
      db.select({ id: presenters.id }).from(presenters).where(eq(presenters.photoAssetId, id)).limit(1),
      db.select({ id: churches.id }).from(churches).where(eq(churches.logoAssetId, id)).limit(1),
      db.select({ id: series.id }).from(series).where(eq(series.coverAssetId, id)).limit(1),
    ]);
    if ((sermonRef.length || presenterRef.length || churchRef.length || seriesRef.length) && !atLeast(user, "admin")) {
      return jsonError("This media asset is still in use by published content", 409);
    }
    if (asset.status !== "deleted") {
      try {
        await getStorageProvider().deleteObject(asset.storageKey);
      } catch (error) {
        console.error("[admin] storage delete failed", error);
      }
    }
    await db
      .update(mediaAssets)
      .set({ status: "deleted", updatedAt: new Date() })
      .where(and(eq(mediaAssets.id, id), ne(mediaAssets.status, "deleted")));
    if (atLeast(user, "admin")) await db.delete(mediaAssets).where(eq(mediaAssets.id, id));
    await audit(user, "media.delete", "media_asset", id, { fileName: asset.fileName, storageKey: asset.storageKey }, ip);
    return jsonOk({ ok: true });
  }

  return jsonError("Unsupported resource for DELETE", 404);
}
