import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { presenters, sermons, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { canAccessPresenterDashboard } from "@/lib/permissions";
import { sermonSchema } from "@/lib/validators";
import { syncSermonRelations, uniqueSlug } from "@/lib/admin-service";
import { audit } from "@/lib/audit";
import { clientIp, isUuid, jsonError, jsonOk, parseJson, requireRateLimit } from "@/lib/api";
import { sendTransactionalEmail, submissionReceivedEmail } from "@/lib/email";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ id: string }> };

async function getOwnPresenter(userId: string, presenterId: string | null) {
  if (presenterId) {
    const [p] = await db.select().from(presenters).where(eq(presenters.id, presenterId)).limit(1);
    if (p && p.userId === userId) return p;
  }
  const [p] = await db.select().from(presenters).where(eq(presenters.userId, userId)).limit(1);
  return p ?? null;
}

export async function GET(_request: Request, { params }: Ctx) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to continue", 401);
  if (!canAccessPresenterDashboard(user)) return jsonError("Presenter access required", 403);
  if (!isUuid(id)) return jsonError("Invalid id", 400);
  const presenter = await getOwnPresenter(user.id, user.presenterId);
  const [row] = await db.select().from(sermons).where(eq(sermons.id, id)).limit(1);
  if (!row) return jsonError("Not found", 404);
  const owns = (presenter && row.presenterId === presenter.id) || row.createdBy === user.id;
  if (!owns) return jsonError("Forbidden", 403);
  return jsonOk(row);
}

export async function PATCH(request: Request, { params }: Ctx) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to continue", 401);
  if (!canAccessPresenterDashboard(user)) return jsonError("Presenter access required", 403);
  if (!isUuid(id)) return jsonError("Invalid id", 400);
  const limited = requireRateLimit(request, `presenter-sermon-update:${user.id}`, 60, 10 * 60_000);
  if (limited) return limited;

  const presenter = await getOwnPresenter(user.id, user.presenterId);
  if (!presenter) return jsonError("Presenter profile not found", 400);

  const [existing] = await db.select().from(sermons).where(eq(sermons.id, id)).limit(1);
  if (!existing) return jsonError("Not found", 404);
  const owns = existing.presenterId === presenter.id || existing.createdBy === user.id;
  if (!owns) return jsonError("Forbidden", 403);

  // Presenters cannot edit published/archived content except not at all; they can edit drafts/changes_requested/rejected/pending_review (before review ideally) but keep simple.
  if (existing.status === "published" || existing.status === "archived") {
    return jsonError("Published or archived sermons cannot be edited by presenters. Contact an administrator.", 403);
  }

  const body = await parseJson(request);
  const parsed = sermonSchema.partial().safeParse(body);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Invalid sermon", 400);
  const input = parsed.data;

  // Presenters may only set draft or pending_review. Never publish/reject/archive.
  let nextStatus = existing.status;
  if (input.status === "pending_review") nextStatus = "pending_review";
  else if (input.status === "draft") nextStatus = "draft";
  // if they submit from changes_requested, allow pending_review
  if (existing.status === "changes_requested" && input.status === "pending_review") nextStatus = "pending_review";
  if (existing.status === "rejected" && input.status === "pending_review") nextStatus = "pending_review";

  const slug = input.slug || (input.title && input.title !== existing.title ? await uniqueSlug("sermons", input.title, id) : undefined);

  const [updated] = await db
    .update(sermons)
    .set({
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(slug ? { slug } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      presenterId: presenter.id, // enforce ownership
      ...(input.churchId !== undefined ? { churchId: input.churchId } : {}),
      ...(input.venue !== undefined ? { venue: input.venue } : {}),
      ...(input.sermonDate !== undefined ? { sermonDate: input.sermonDate } : {}),
      ...(input.language !== undefined ? { language: input.language } : {}),
      ...(input.coverAssetId !== undefined ? { coverAssetId: input.coverAssetId } : {}),
      ...(input.audioAssetId !== undefined ? { audioAssetId: input.audioAssetId } : {}),
      ...(input.videoAssetId !== undefined ? { videoAssetId: input.videoAssetId } : {}),
      ...(input.durationSeconds !== undefined ? { durationSeconds: input.durationSeconds } : {}),
      ...(input.allowDownload !== undefined ? { allowDownload: input.allowDownload } : {}),
      ...(input.distributionLicense !== undefined ? { distributionLicense: input.distributionLicense } : {}),
      status: nextStatus,
      ...(nextStatus === "pending_review" && existing.status !== "pending_review" ? { submittedAt: new Date(), reviewNote: "" } : {}),
      publishedAt: null, // presenter can never publish
      updatedAt: new Date(),
    })
    .where(eq(sermons.id, id))
    .returning();

  await syncSermonRelations(id, input);
  await audit(user, "sermon.update.presenter", "sermon", id, { status: nextStatus }, clientIp(request));

  if (nextStatus === "pending_review" && existing.status !== "pending_review") {
    const [u] = await db.select({ name: users.name, email: users.email }).from(users).where(eq(users.id, user.id)).limit(1);
    if (u) {
      const email = submissionReceivedEmail(u.name, updated.title);
      await sendTransactionalEmail({ to: { email: u.email, name: u.name }, subject: email.subject, html: email.html });
    }
  }

  return jsonOk(updated);
}
