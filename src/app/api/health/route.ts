import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { getEnv, getStorageConfig } from "@/lib/env";
import { getStorageProvider } from "@/lib/storage";
import { jsonOk } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  let database: "ok" | "error" = "ok";
  let dbError: string | null = null;
  try {
    await db.execute(sql`select 1`);
  } catch (error) {
    database = "error";
    dbError = error instanceof Error ? error.message : String(error);
  }

  const storageConfig = getStorageConfig();
  const provider = getStorageProvider();
  const env = getEnv();

  return jsonOk(
    {
      status: database === "ok" ? "ok" : "degraded",
      app: "Sabbath Voice",
      timestamp: new Date().toISOString(),
      services: {
        postgres: { status: database, error: dbError, branch: env.NEON_BRANCH || null },
        storage: {
          status: "configured",
          provider: provider.name,
          bucket: provider.bucket,
          r2Configured: storageConfig.provider === "r2",
          neonStorageConfigured: storageConfig.provider === "neon",
        },
        auth: { status: "configured", provider: "Better Auth (self-managed on Neon Postgres)" },
        aiGateway: {
          status: env.NEON_AI_GATEWAY_TOKEN && env.NEON_AI_GATEWAY_BASE_URL ? "configured" : "not_configured",
          baseUrl: env.NEON_AI_GATEWAY_BASE_URL || null,
        },
        functions: { status: "configured", helloBaseUrl: env.NEON_FUNCTION_HELLO_BASE_URL || null },
        realtime: { status: Boolean(env.NEON_BRANCH) ? "configured" : "not_configured" },
      },
    },
    database === "ok" ? 200 : 503,
  );
}
