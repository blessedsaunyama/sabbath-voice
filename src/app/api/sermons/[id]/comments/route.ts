import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { comments, sermons } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { getSermonComments } from "@/lib/comments";
import { commentSchema } from "@/lib/validators";
import { audit } from "@/lib/audit";
import { clientIp, isUuid, jsonError, jsonOk, parseJson, requireRateLimit } from "@/lib/api";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Invalid sermon id", 400);
  const user = await getCurrentUser();
  return jsonOk(await getSermonComments(id, user?.id ?? null));
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Invalid sermon id", 400);
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to comment", 401);
  const limited = requireRateLimit(request, `comment:${user.id}`, 15, 10 * 60_000);
  if (limited) return limited;

  const [sermon] = await db.select({ id: sermons.id }).from(sermons).where(and(eq(sermons.id, id), eq(sermons.status, "published"))).limit(1);
  if (!sermon) return jsonError("Sermon not found", 404);

  const body = await parseJson(request);
  const parsed = commentSchema.safeParse({ ...body, sermonId: id });
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Invalid comment", 400);

  if (parsed.data.parentId) {
    const [parent] = await db
      .select({ id: comments.id })
      .from(comments)
      .where(and(eq(comments.id, parsed.data.parentId), eq(comments.sermonId, id)))
      .limit(1);
    if (!parent) return jsonError("Parent comment not found", 404);
  }

  const [created] = await db
    .insert(comments)
    .values({
      sermonId: id,
      userId: user.id,
      parentId: parsed.data.parentId ?? null,
      body: parsed.data.body,
      status: "approved",
    })
    .returning();
  await audit(user, "comment.create", "comment", created.id, { sermonId: id }, clientIp(request));
  return jsonOk(await getSermonComments(id, user.id), 201);
}
