import { NextResponse } from "next/server";
import { getCurrentUser, type SessionUser } from "@/lib/auth";
import { canAccessAdmin } from "@/lib/permissions";
import { checkRateLimit, clientKey, rateLimitResponse } from "@/lib/rate-limit";

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function jsonError(error: string, status = 400, headers?: HeadersInit) {
  return NextResponse.json({ error }, { status, headers });
}

export async function parseJson(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await request.json();
    return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function requireRateLimit(request: Request, scope: string, limit: number, windowMs: number) {
  const result = checkRateLimit(clientKey(request, scope), limit, windowMs);
  return result.ok ? null : rateLimitResponse(result.retryAfterSeconds);
}

export async function requireUser(): Promise<SessionUser | null> {
  return getCurrentUser();
}

export async function requireAdmin(): Promise<SessionUser | null> {
  const user = await getCurrentUser();
  return canAccessAdmin(user) ? user : null;
}

export function clientIp(request: Request): string | null {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || null;
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
