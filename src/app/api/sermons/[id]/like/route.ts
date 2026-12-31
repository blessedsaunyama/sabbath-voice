import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { likes, sermons } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { isUuid, jsonError, jsonOk, requireRateLimit } from "@/lib/api";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Invalid sermon id", 400);
  const user = await getCurrentUser();
  const [sermon] = await db.select({ likeCount: sermons.likeCount }).from(sermons).where(and(eq(sermons.id, id), eq(sermons.status, "published"))).limit(1);
  if (!sermon) return jsonError("Sermon not found", 404);
  let liked = false;
  if (user) {
    const [row] = await db.select().from(likes).where(and(eq(likes.userId, user.id), eq(likes.sermonId, id))).limit(1);
    liked = Boolean(row);
  }
  return jsonOk({ liked, likeCount: sermon.likeCount });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Invalid sermon id", 400);
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to like sermons", 401);
  const limited = requireRateLimit(request, `like:${user.id}`, 60, 60_000);
  if (limited) return limited;

  const [sermon] = await db.select({ id: sermons.id }).from(sermons).where(and(eq(sermons.id, id), eq(sermons.status, "published"))).limit(1);
  if (!sermon) return jsonError("Sermon not found", 404);

  const [existing] = await db.select().from(likes).where(and(eq(likes.userId, user.id), eq(likes.sermonId, id))).limit(1);
  let liked: boolean;
  if (existing) {
    await db.delete(likes).where(and(eq(likes.userId, user.id), eq(likes.sermonId, id)));
    await db.update(sermons).set({ likeCount: sql`greatest(0, ${sermons.likeCount} - 1)` }).where(eq(sermons.id, id));
    liked = false;
  } else {
    await db.insert(likes).values({ userId: user.id, sermonId: id }).onConflictDoNothing();
    await db.update(sermons).set({ likeCount: sql`${sermons.likeCount} + 1` }).where(eq(sermons.id, id));
    liked = true;
  }
  const [row] = await db.select({ likeCount: sermons.likeCount }).from(sermons).where(eq(sermons.id, id)).limit(1);
  return jsonOk({ liked, likeCount: row?.likeCount ?? 0 });
}
