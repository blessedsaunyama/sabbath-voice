import { db } from "@/lib/db";
import { auditLogs } from "@/db/schema";
import type { SessionUser } from "@/lib/auth";

export async function audit(
  actor: SessionUser | null,
  action: string,
  entityType: string,
  entityId?: string | null,
  metadata: Record<string, unknown> = {},
  ipAddress?: string | null,
): Promise<void> {
  await db.insert(auditLogs).values({
    actorId: actor?.id ?? null,
    action,
    entityType,
    entityId: entityId ?? null,
    metadata,
    ipAddress: ipAddress ?? null,
  });
}
