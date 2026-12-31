import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { playlistItems, playlists, sermons } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { playlistSchema } from "@/lib/validators";
import { isUuid, jsonError, jsonOk, parseJson } from "@/lib/api";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Invalid playlist id", 400);
  const user = await getCurrentUser();
  const [row] = await db.select().from(playlists).where(eq(playlists.id, id)).limit(1);
  if (!row || (!row.isPublic && row.userId !== user?.id)) return jsonError("Playlist not found", 404);
  const items = await db.select().from(playlistItems).where(eq(playlistItems.playlistId, id));
  return jsonOk({ ...row, sermonIds: items.map((i) => i.sermonId) });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Invalid playlist id", 400);
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to edit playlists", 401);
  const [row] = await db.select().from(playlists).where(and(eq(playlists.id, id), eq(playlists.userId, user.id))).limit(1);
  if (!row) return jsonError("Playlist not found", 404);
  const parsed = playlistSchema.partial().safeParse(await parseJson(request));
  if (!parsed.success) return jsonError("Invalid playlist", 400);
  const [updated] = await db.update(playlists).set({ ...parsed.data, updatedAt: new Date() }).where(eq(playlists.id, id)).returning();
  return jsonOk(updated);
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Invalid playlist id", 400);
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to delete playlists", 401);
  const deleted = await db.delete(playlists).where(and(eq(playlists.id, id), eq(playlists.userId, user.id))).returning({ id: playlists.id });
  if (!deleted.length) return jsonError("Playlist not found", 404);
  return jsonOk({ ok: true });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Invalid playlist id", 400);
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to edit playlists", 401);
  const [row] = await db.select().from(playlists).where(and(eq(playlists.id, id), eq(playlists.userId, user.id))).limit(1);
  if (!row) return jsonError("Playlist not found", 404);

  const body = await parseJson(request);
  const sermonId = body?.sermonId;
  if (!isUuid(sermonId)) return jsonError("Invalid sermonId", 400);
  const [sermon] = await db.select({ id: sermons.id }).from(sermons).where(and(eq(sermons.id, sermonId), eq(sermons.status, "published"))).limit(1);
  if (!sermon) return jsonError("Sermon not found", 404);

  const [existing] = await db.select().from(playlistItems).where(and(eq(playlistItems.playlistId, id), eq(playlistItems.sermonId, sermonId))).limit(1);
  if (existing) {
    await db.delete(playlistItems).where(and(eq(playlistItems.playlistId, id), eq(playlistItems.sermonId, sermonId)));
    return jsonOk({ added: false });
  }
  const [{ maxPos }] = await db.select({ maxPos: sql<number>`coalesce(max(${playlistItems.position}), 0)::int` }).from(playlistItems).where(eq(playlistItems.playlistId, id));
  await db.insert(playlistItems).values({ playlistId: id, sermonId, position: maxPos + 1 }).onConflictDoNothing();
  return jsonOk({ added: true }, 201);
}
