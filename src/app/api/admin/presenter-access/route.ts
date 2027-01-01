import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { presenters, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { canManagePresenterPrivileges } from "@/lib/permissions";
import { grantPresenterSchema } from "@/lib/validators";
import { audit } from "@/lib/audit";
import { clientIp, jsonError, jsonOk, parseJson, requireRateLimit } from "@/lib/api";
import { uniqueSlug } from "@/lib/admin-service";
import { presenterGrantedEmail, presenterRevokedEmail, sendTransactionalEmail } from "@/lib/email";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to continue", 401);
  if (!canManagePresenterPrivileges(user)) return jsonError("Forbidden", 403);
  const limited = requireRateLimit(request, `presenter-access:${user.id}`, 60, 10 * 60_000);
  if (limited) return limited;

  const body = await parseJson(request);
  const parsed = grantPresenterSchema.safeParse(body);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Invalid request", 400);
  const { userId, presenterId, createPresenter, title, churchId } = parsed.data;

  const [target] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!target) return jsonError("User not found", 404);

  let linkedPresenterId: string | null = presenterId ?? null;

  if (linkedPresenterId) {
    const [p] = await db.select().from(presenters).where(eq(presenters.id, linkedPresenterId)).limit(1);
    if (!p) return jsonError("Presenter record not found", 404);
    if (p.userId && p.userId !== userId) return jsonError("This presenter record is already linked to another user", 409);
    await db.update(presenters).set({ userId, updatedAt: new Date() }).where(eq(presenters.id, linkedPresenterId));
  } else {
    const [existing] = await db.select().from(presenters).where(eq(presenters.userId, userId)).limit(1);
    if (existing) {
      linkedPresenterId = existing.id;
    } else if (createPresenter !== false) {
      const slug = await uniqueSlug("presenters", target.name || "presenter");
      const [created] = await db
        .insert(presenters)
        .values({
          userId,
          name: target.name,
          slug,
          title: title || "Presenter",
          biography: target.bio || "",
          email: target.email,
          churchName: target.churchAffiliation || null,
          churchId: churchId ?? null,
        })
        .returning();
      linkedPresenterId = created.id;
    }
  }

  await db.update(users).set({ isPresenter: true, updatedAt: new Date() }).where(eq(users.id, userId));
  await audit(user, "presenter.grant", "user", userId, { presenterId: linkedPresenterId }, clientIp(request));

  const email = presenterGrantedEmail(target.name);
  await sendTransactionalEmail({ to: { email: target.email, name: target.name }, subject: email.subject, html: email.html });

  return jsonOk({ ok: true, userId, presenterId: linkedPresenterId, isPresenter: true });
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to continue", 401);
  if (!canManagePresenterPrivileges(user)) return jsonError("Forbidden", 403);
  const limited = requireRateLimit(request, `presenter-access:${user.id}`, 60, 10 * 60_000);
  if (limited) return limited;

  const body = await parseJson(request);
  const userId = typeof body?.userId === "string" ? body.userId : null;
  if (!userId) return jsonError("userId is required", 400);

  const [target] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!target) return jsonError("User not found", 404);

  await db.update(users).set({ isPresenter: false, updatedAt: new Date() }).where(eq(users.id, userId));
  // Keep the presenter record/history but unlinking is not required; privilege is the gate.
  // We leave presenters.userId so content ownership remains traceable.
  await audit(user, "presenter.revoke", "user", userId, {}, clientIp(request));

  const email = presenterRevokedEmail(target.name);
  await sendTransactionalEmail({ to: { email: target.email, name: target.name }, subject: email.subject, html: email.html });

  return jsonOk({ ok: true, userId, isPresenter: false });
}
