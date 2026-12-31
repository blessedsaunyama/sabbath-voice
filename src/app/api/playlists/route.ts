import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { playlistItems, playlists } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { playlistSchema } from "@/lib/validators";
import { jsonError, jsonOk, parseJson, requireRateLimit } from "@/lib/api";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to view playlists", 401);
  const rows = await db.select().from(playlists).where(eq(playlists.userId, user.id)).orderBy(desc(playlists.createdAt));
  const items = await db.select().from(playlistItems);
  return jsonOk(rows.map((p) => ({ ...p, sermonIds: items.filter((i) => i.playlistId === p.id).map((i) => i.sermonId) })));
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to create playlists", 401);
  const limited = requireRateLimit(request, `playlist:${user.id}`, 30, 10 * 60_000);
  if (limited) return limited;
  const parsed = playlistSchema.safeParse(await parseJson(request));
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Invalid playlist", 400);
  const [created] = await db.insert(playlists).values({ userId: user.id, ...parsed.data }).returning();
  return jsonOk({ ...created, sermonIds: [] }, 201);
}
