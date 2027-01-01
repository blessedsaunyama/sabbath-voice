import { db } from "@/lib/db";
import { series } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { canAccessPresenterDashboard } from "@/lib/permissions";
import { seriesSchema } from "@/lib/validators";
import { uniqueSlug } from "@/lib/admin-service";
import { audit } from "@/lib/audit";
import { clientIp, jsonError, jsonOk, parseJson, requireRateLimit } from "@/lib/api";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to continue", 401);
  if (!canAccessPresenterDashboard(user)) return jsonError("Presenter access required", 403);
  const limited = requireRateLimit(request, `presenter-series:${user.id}`, 30, 10 * 60_000);
  if (limited) return limited;
  const body = await parseJson(request);
  const parsed = seriesSchema.safeParse(body);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Invalid series", 400);
  const slug = await uniqueSlug("series", parsed.data.title);
  const [created] = await db.insert(series).values({ ...parsed.data, slug, creatorId: user.id }).returning();
  await audit(user, "series.create.presenter", "series", created.id, { title: created.title }, clientIp(request));
  return jsonOk(created, 201);
}
