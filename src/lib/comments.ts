import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { comments, users } from "@/db/schema";
import type { CommentItem } from "@/components/comment-section";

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
    })
    .from(comments)
    .innerJoin(users, eq(comments.userId, users.id))
    .where(and(eq(comments.sermonId, sermonId), inArray(comments.status, ["approved", "pending"])))
    .orderBy(asc(comments.createdAt))
    .limit(200);

  return rows
    .filter((r) => r.status === "approved" || r.userId === viewerId)
    .map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
      isMine: viewerId === r.userId,
    }));
}
