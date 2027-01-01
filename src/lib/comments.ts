import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { comments, users } from "@/db/schema";
import type { CommentItem } from "@/components/comment-section";

function buildAffiliation(row: {
  churchAffiliation: string | null;
  location: string | null;
  country: string | null;
  profileVisibility: { churchAffiliation?: boolean; location?: boolean; country?: boolean } | null;
}) {
  const v = row.profileVisibility || {};
  const parts: string[] = [];
  if (v.churchAffiliation !== false && row.churchAffiliation) parts.push(row.churchAffiliation);
  const place = [v.location !== false ? row.location : null, v.country !== false ? row.country : null].filter(Boolean).join(", ");
  if (place) parts.push(place);
  return parts.length ? parts.join(" · ") : null;
}

export async function getSermonComments(sermonId: string, viewerId: string | null): Promise<CommentItem[]> {
  const rows = await db
    .select({
      id: comments.id,
      body: comments.body,
      createdAt: comments.createdAt,
      updatedAt: comments.updatedAt,
      status: comments.status,
      userId: comments.userId,
      parentId: comments.parentId,
      author: users.name,
      churchAffiliation: users.churchAffiliation,
      location: users.location,
      country: users.country,
      profileVisibility: users.profileVisibility,
    })
    .from(comments)
    .innerJoin(users, eq(comments.userId, users.id))
    .where(and(eq(comments.sermonId, sermonId), inArray(comments.status, ["approved", "pending"])))
    .orderBy(asc(comments.createdAt))
    .limit(200);

  return rows
    .filter((r) => r.status === "approved" || r.userId === viewerId)
    .map((r) => ({
      id: r.id,
      body: r.body,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
      status: r.status,
      userId: r.userId,
      parentId: r.parentId,
      author: r.author,
      affiliation: buildAffiliation(r),
      isMine: viewerId === r.userId,
    }));
}
