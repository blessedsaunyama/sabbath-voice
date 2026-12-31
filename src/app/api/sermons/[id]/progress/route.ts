import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { listeningProgress, sermons } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { progressSchema } from "@/lib/validators";
import { isUuid, jsonError, jsonOk, parseJson } from "@/lib/api";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Invalid sermon id", 400);
  const user = await getCurrentUser();
  if (!user) return jsonOk({ progress: null });
  const [row] = await db
    .select()
    .from(listeningProgress)
    .where(and(eq(listeningProgress.userId, user.id), eq(listeningProgress.sermonId, id)))
    .limit(1);
  return jsonOk({ progress: row ?? null });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Invalid sermon id", 400);
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to sync listening progress", 401);

  const body = await parseJson(request);
  const parsed = progressSchema.safeParse(body);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Invalid progress", 400);

  const [sermon] = await db.select({ id: sermons.id, durationSeconds: sermons.durationSeconds }).from(sermons).where(and(eq(sermons.id, id), eq(sermons.status, "published"))).limit(1);
  if (!sermon) return jsonError("Sermon not found", 404);

  const { positionSeconds, durationSeconds, completed } = parsed.data;
  const isCompleted = completed ?? (durationSeconds > 0 && positionSeconds >= durationSeconds * 0.95);
  const [row] = await db
    .insert(listeningProgress)
    .values({
      userId: user.id,
      sermonId: id,
      positionSeconds: isCompleted ? 0 : positionSeconds,
      durationSeconds: durationSeconds || sermon.durationSeconds,
      completed: isCompleted,
      lastPlayedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [listeningProgress.userId, listeningProgress.sermonId],
      set: {
        positionSeconds: isCompleted ? 0 : positionSeconds,
        durationSeconds: durationSeconds || sermon.durationSeconds,
        completed: isCompleted,
        lastPlayedAt: new Date(),
      },
    })
    .returning();
  return jsonOk({ progress: row });
}
