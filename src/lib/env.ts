import { z } from "zod";

const optionalUrl = z.string().url().optional().or(z.literal("")).transform((v) => (v ? v : undefined));

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  DATABASE_URL_UNPOOLED: z.string().optional(),
  BETTER_AUTH_SECRET: z.string().min(16, "BETTER_AUTH_SECRET must be at least 16 characters").optional(),
  BETTER_AUTH_URL: optionalUrl,
  APP_URL: optionalUrl,
  NEXT_PUBLIC_APP_URL: optionalUrl,
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ENDPOINT: optionalUrl,
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET_NAME: z.string().optional(),
  R2_PUBLIC_URL: optionalUrl,
  R2_PUBLIC_BASE_URL: optionalUrl,
  NEON_FUNCTION_HELLO_BASE_URL: optionalUrl,
  AWS_ACCESS_KEY_ID: z.string().optional(),
  AWS_SECRET_ACCESS_KEY: z.string().optional(),
  AWS_ENDPOINT_URL_S3: optionalUrl,
  AWS_REGION: z.string().optional(),
  NEON_STORAGE_BUCKET: z.string().optional(),
  NEON_AI_GATEWAY_BASE_URL: optionalUrl,
  NEON_AI_GATEWAY_TOKEN: z.string().optional(),
  NEON_BRANCH: z.string().optional(),
  MAX_UPLOAD_BYTES: z.coerce.number().int().positive().default(262_144_000),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

export type AppEnv = z.infer<typeof envSchema>;

let cached: AppEnv | null = null;

/** Validates environment variables once per process. */
export function getEnv(): AppEnv {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  cached = parsed.data;
  return cached;
}

export function getAppUrl(): string {
  const env = getEnv();
  return env.BETTER_AUTH_URL || env.APP_URL || env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
}

export function getStorageConfig() {
  const env = getEnv();
  const r2Endpoint = env.R2_ENDPOINT || (env.R2_ACCOUNT_ID ? `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com` : undefined);
  if (r2Endpoint && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY && env.R2_BUCKET_NAME) {
    return {
      provider: "r2" as const,
      bucket: env.R2_BUCKET_NAME.trim().replace(/^["']|["']$/g, ""),
      accountId: env.R2_ACCOUNT_ID,
      accessKeyId: env.R2_ACCESS_KEY_ID.trim().replace(/^["']|["']$/g, ""),
      secretAccessKey: env.R2_SECRET_ACCESS_KEY.trim().replace(/^["']|["']$/g, ""),
      publicBaseUrl: env.R2_PUBLIC_BASE_URL || env.R2_PUBLIC_URL,
      endpoint: r2Endpoint.trim().replace(/^["']|["']$/g, ""),
      region: "auto",
    };
  }
  if (env.AWS_ENDPOINT_URL_S3 && env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY) {
    return {
      provider: "neon" as const,
      bucket: env.NEON_STORAGE_BUCKET || "assets",
      accessKeyId: env.AWS_ACCESS_KEY_ID,
      secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
      endpoint: env.AWS_ENDPOINT_URL_S3,
      region: env.AWS_REGION || "us-east-2",
      publicBaseUrl: undefined,
    };
  }
  return { provider: "local" as const, bucket: "local", maxBytes: env.MAX_UPLOAD_BYTES };
}
