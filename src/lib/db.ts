import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "@/db/schema";
import { getEnv } from "@/lib/env";

declare global {
  // eslint-disable-next-line no-var
  var __sabbathVoicePool: Pool | undefined;
}

function createPool(): Pool {
  const env = getEnv();
  const pool = new Pool({
    connectionString: env.DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 15_000,
  });
  // Handle idle-client disconnects without crashing serverless isolates.
  pool.on("error", (err) => {
    console.error("[db] idle client error", err.message);
  });
  return pool;
}

export const pool = globalThis.__sabbathVoicePool ?? createPool();
if (process.env.NODE_ENV !== "production") globalThis.__sabbathVoicePool = pool;

export const db = drizzle(pool, { schema });
export { schema };
