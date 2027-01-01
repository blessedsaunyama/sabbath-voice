import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { profileSchema } from "@/lib/validators";
import { audit } from "@/lib/audit";
import { clientIp, jsonError, jsonOk, parseJson, requireRateLimit } from "@/lib/api";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to continue", 401);
  const [row] = await db
    .select({
      id: users.id,
      name: users.name,
      username: users.username,
      email: users.email,
      image: users.image,
      bio: users.bio,
      churchAffiliation: users.churchAffiliation,
      country: users.country,
      location: users.location,
      phone: users.phone,
      role: users.role,
      isPresenter: users.isPresenter,
      profileVisibility: users.profileVisibility,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);
  if (!row) return jsonError("User not found", 404);
  return jsonOk(row);
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to continue", 401);
  const limited = requireRateLimit(request, `profile:${user.id}`, 30, 10 * 60_000);
  if (limited) return limited;
  const body = await parseJson(request);
  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Invalid profile", 400);
  const input = parsed.data;

  // Username uniqueness check
  if (input.username) {
    const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.username, input.username)).limit(1);
    if (existing && existing.id !== user.id) return jsonError("That username is already taken", 409);
  }

  const [updated] = await db
    .update(users)
    .set({
      name: input.name,
      username: input.username ?? null,
      bio: input.bio ?? "",
      churchAffiliation: input.churchAffiliation ?? "",
      country: input.country ?? "",
      location: input.location ?? "",
      phone: input.phone ?? null,
      image: input.image ?? null,
      profileVisibility: input.profileVisibility,
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id))
    .returning({
      id: users.id,
      name: users.name,
      username: users.username,
      email: users.email,
      image: users.image,
      bio: users.bio,
      churchAffiliation: users.churchAffiliation,
      country: users.country,
      location: users.location,
      phone: users.phone,
      role: users.role,
      isPresenter: users.isPresenter,
      profileVisibility: users.profileVisibility,
    });

  await audit(user, "profile.update", "user", user.id, {}, clientIp(request));
  return jsonOk(updated);
}
