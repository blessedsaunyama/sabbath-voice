import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { churchMembers, type UserRole } from "@/db/schema";
import type { SessionUser } from "@/lib/auth";

const ROLE_RANK: Record<UserRole, number> = {
  user: 0,
  admin: 1,
  super_admin: 2,
};

export function hasRole(user: SessionUser | null, ...roles: UserRole[]): boolean {
  if (!user) return false;
  return roles.includes(user.role);
}

export function atLeast(user: SessionUser | null, role: UserRole): boolean {
  if (!user) return false;
  return ROLE_RANK[user.role] >= ROLE_RANK[role];
}

export async function getChurchMembership(userId: string, churchId: string) {
  const [row] = await db
    .select()
    .from(churchMembers)
    .where(and(eq(churchMembers.userId, userId), eq(churchMembers.churchId, churchId)))
    .limit(1);
  return row ?? null;
}

export async function canManageChurch(user: SessionUser | null): Promise<boolean> {
  return Boolean(user && atLeast(user, "admin"));
}

export function canManageAnyChurch(user: SessionUser | null): boolean {
  if (!user) return false;
  return atLeast(user, "admin");
}

export async function canManageSermon(
  user: SessionUser | null,
  sermon: { churchId?: string | null; createdBy?: string | null; presenterId?: string | null },
): Promise<boolean> {
  if (!user) return false;
  if (atLeast(user, "admin")) return true;
  if (!canManageAnyChurch(user)) return false;
  if (sermon.churchId && (await canManageChurch(user))) return true;
  if (sermon.createdBy === user.id) return true;
  return false;
}

export function canUploadMedia(user: SessionUser | null): boolean {
  return atLeast(user, "admin") || Boolean(user?.isPresenter);
}

export function canModerate(user: SessionUser | null): boolean {
  return atLeast(user, "admin");
}

export function canManageUsers(user: SessionUser | null): boolean {
  return user?.role === "super_admin";
}

export function canAccessAdmin(user: SessionUser | null): boolean {
  return atLeast(user, "admin");
}

export function canAccessPresenterDashboard(user: SessionUser | null): boolean {
  return Boolean(user?.isPresenter);
}

export function canPublishSermons(user: SessionUser | null): boolean {
  return atLeast(user, "admin");
}

export function canManagePresenterPrivileges(user: SessionUser | null): boolean {
  return atLeast(user, "admin");
}

export function canManageAdminRoles(user: SessionUser | null): boolean {
  return user?.role === "super_admin";
}
