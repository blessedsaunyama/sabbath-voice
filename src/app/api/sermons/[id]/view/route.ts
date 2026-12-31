import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { playEvents, sermons } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { isUuid, jsonError, jsonOk, requireRateLimit, parseJson } from "@/lib/api";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Invalid sermon id", 400);
  const limited = requireRateLimit(request, `view:${id}`, 20, 60_000);
  if (limited) return limited;

  const [row] = await db
    .update(sermons)
    .set({ viewCount: sql`${sermons.viewCount} + 1` })
    .where(eq(sermons.id, id))
    .returning({ id: sermons.id, status: sermons.status });
  if (!row || row.status !== "published") return jsonError("Sermon not found", 404);

  const body = await parseJson(request);
  const isPlay = body?.event === "play";
  if (isPlay) {
    await db.update(sermons).set({ playCount: sql`${sermons.playCount} + 1` }).where(eq(sermons.id, id));
  }
  const user = await getCurrentUser();
  await db.insert(playEvents).values({
    sermonId: id,
    userId: user?.id ?? null,
    eventType: isPlay ? "play" : "view",
  });
  return jsonOk({ ok: true });
}
