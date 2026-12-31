import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { comments, reports } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { clientIp, isUuid, jsonError, jsonOk, parseJson, requireRateLimit } from "@/lib/api";

export const runtime = "nodejs";

const schema = z.object({ reason: z.string().trim().min(3).max(120), details: z.string().trim().max(1000).default("") });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Invalid comment id", 400);
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to report content", 401);
  const limited = requireRateLimit(request, `report:${user.id}`, 20, 60 * 60_000);
  if (limited) return limited;

  const [comment] = await db.select({ id: comments.id }).from(comments).where(eq(comments.id, id)).limit(1);
  if (!comment) return jsonError("Comment not found", 404);

  const parsed = schema.safeParse(await parseJson(request));
  if (!parsed.success) return jsonError("Please provide a reason", 400);

  const [created] = await db
    .insert(reports)
    .values({ reporterId: user.id, targetType: "comment", targetId: id, reason: parsed.data.reason, details: parsed.data.details })
    .returning();
  await audit(user, "report.create", "report", created.id, { targetType: "comment", targetId: id }, clientIp(request));
  return jsonOk({ ok: true, reportId: created.id }, 201);
}
