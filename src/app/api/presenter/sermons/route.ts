import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { presenters, sermons, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { canAccessPresenterDashboard } from "@/lib/permissions";
import { sermonSchema } from "@/lib/validators";
import { syncSermonRelations, uniqueSlug } from "@/lib/admin-service";
import { audit } from "@/lib/audit";
import { clientIp, jsonError, jsonOk, parseJson, requireRateLimit } from "@/lib/api";
import { sendTransactionalEmail, submissionReceivedEmail } from "@/lib/email";

export const runtime = "nodejs";

async function getOwnPresenter(userId: string, presenterId: string | null) {
  if (presenterId) {
    const [p] = await db.select().from(presenters).where(eq(presenters.id, presenterId)).limit(1);
    if (p && p.userId === userId) return p;
  }
  const [p] = await db.select().from(presenters).where(eq(presenters.userId, userId)).limit(1);
  return p ?? null;
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to continue", 401);
  if (!canAccessPresenterDashboard(user)) return jsonError("Presenter access required", 403);
  const limited = requireRateLimit(request, `presenter-sermon-create:${user.id}`, 30, 10 * 60_000);
  if (limited) return limited;

  const body = await parseJson(request);
  const parsed = sermonSchema.safeParse(body);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Invalid sermon", 400);
  const input = parsed.data;

  const presenter = await getOwnPresenter(user.id, user.presenterId);
  if (!presenter) return jsonError("Your presenter profile is not set up yet. Ask an admin to link your presenter record.", 400);

  // Presenters can only create drafts or submit for review. Never publish.
  const status = input.status === "pending_review" ? "pending_review" : "draft";
  const slug = await uniqueSlug("sermons", input.slug || input.title);

  const [created] = await db
    .insert(sermons)
    .values({
      title: input.title,
      slug,
      description: input.description,
      presenterId: presenter.id,
      churchId: input.churchId ?? presenter.churchId ?? null,
      venue: input.venue ?? null,
      sermonDate: input.sermonDate ?? null,
      publishedAt: null,
      language: input.language,
      coverAssetId: input.coverAssetId ?? null,
      audioAssetId: input.audioAssetId ?? null,
      videoAssetId: input.videoAssetId ?? null,
      durationSeconds: input.durationSeconds,
      status,
      allowDownload: input.allowDownload,
      distributionLicense: input.distributionLicense,
      createdBy: user.id,
      submittedAt: status === "pending_review" ? new Date() : null,
      reviewNote: "",
    })
    .returning();

  await syncSermonRelations(created.id, { ...input, seriesId: input.seriesId ?? null, episodeNumber: input.episodeNumber ?? null });
  await audit(user, "sermon.submit", "sermon", created.id, { title: created.title, status }, clientIp(request));

  if (status === "pending_review") {
    const [u] = await db.select({ name: users.name, email: users.email }).from(users).where(eq(users.id, user.id)).limit(1);
    if (u) {
      const email = submissionReceivedEmail(u.name, created.title);
      await sendTransactionalEmail({ to: { email: u.email, name: u.name }, subject: email.subject, html: email.html });
    }
  }

  return jsonOk(created, 201);
}
