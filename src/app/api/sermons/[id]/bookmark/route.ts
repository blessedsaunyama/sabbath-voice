import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { bookmarks, sermons } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { isUuid, jsonError, jsonOk, requireRateLimit } from "@/lib/api";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Invalid sermon id", 400);
  const user = await getCurrentUser();
  if (!user) return jsonOk({ bookmarked: false });
  const [row] = await db.select().from(bookmarks).where(and(eq(bookmarks.userId, user.id), eq(bookmarks.sermonId, id))).limit(1);
  return jsonOk({ bookmarked: Boolean(row) });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Invalid sermon id", 400);
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to save sermons", 401);
  const limited = requireRateLimit(request, `bookmark:${user.id}`, 60, 60_000);
  if (limited) return limited;

  const [sermon] = await db.select({ id: sermons.id }).from(sermons).where(and(eq(sermons.id, id), eq(sermons.status, "published"))).limit(1);
  if (!sermon) return jsonError("Sermon not found", 404);

  const [existing] = await db.select().from(bookmarks).where(and(eq(bookmarks.userId, user.id), eq(bookmarks.sermonId, id))).limit(1);
  let bookmarked: boolean;
  if (existing) {
    await db.delete(bookmarks).where(and(eq(bookmarks.userId, user.id), eq(bookmarks.sermonId, id)));
    bookmarked = false;
  } else {
    await db.insert(bookmarks).values({ userId: user.id, sermonId: id }).onConflictDoNothing();
    bookmarked = true;
  }
  return jsonOk({ bookmarked });
}
