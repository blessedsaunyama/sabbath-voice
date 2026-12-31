import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { comments } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { canModerate } from "@/lib/permissions";
import { audit } from "@/lib/audit";
import { clientIp, isUuid, jsonError, jsonOk, parseJson } from "@/lib/api";

export const runtime = "nodejs";

const updateSchema = z.object({ body: z.string().trim().min(2).max(2000) });

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Invalid comment id", 400);
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to edit comments", 401);

  const [existing] = await db.select().from(comments).where(eq(comments.id, id)).limit(1);
  if (!existing) return jsonError("Comment not found", 404);
  if (existing.userId !== user.id && !canModerate(user)) return jsonError("Forbidden", 403);

  const parsed = updateSchema.safeParse(await parseJson(request));
  if (!parsed.success) return jsonError("Invalid comment", 400);
  const [updated] = await db
    .update(comments)
    .set({ body: parsed.data.body, updatedAt: new Date() })
    .where(eq(comments.id, id))
    .returning();
  await audit(user, "comment.update", "comment", id, {}, clientIp(request));
  return jsonOk(updated);
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Invalid comment id", 400);
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to delete comments", 401);

  const [existing] = await db.select().from(comments).where(eq(comments.id, id)).limit(1);
  if (!existing) return jsonError("Comment not found", 404);
  if (existing.userId !== user.id && !canModerate(user)) return jsonError("Forbidden", 403);

  await db.update(comments).set({ status: "removed", body: "[removed]", updatedAt: new Date() }).where(eq(comments.id, id));
  await audit(user, "comment.remove", "comment", id, {}, clientIp(request));
  return jsonOk({ ok: true });
}
