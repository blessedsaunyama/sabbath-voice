import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { presenters, type UserRole } from "@/db/schema";
import { resetPasswordEmail, sendTransactionalEmail, verifyEmailEmail } from "@/lib/email";

const env = getEnv();

export const auth = betterAuth({
  appName: "Sabbath Voice",
  secret: env.BETTER_AUTH_SECRET || (process.env.NODE_ENV !== "production" ? "dev-only-secret-change-me-32chars" : undefined),
  // Derive the origin from the incoming host so the production alias, Vercel
  // preview/deployment URLs, and local dev all share one trusted auth config.
  baseURL: {
    allowedHosts: [
      "sabbath-voice.vercel.app",
      "sabbath-voice-*.vercel.app",
      "localhost",
      "127.0.0.1",
    ],
    fallback: env.BETTER_AUTH_URL || env.APP_URL || env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  },
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      users: schema.users,
      sessions: schema.sessions,
      accounts: schema.accounts,
      verifications: schema.verifications,
    },
    usePlural: true,
  }),
  advanced: {
    database: { generateId: () => crypto.randomUUID() },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    requireEmailVerification: false,
    sendResetPassword: async ({ user, url }) => {
      const email = resetPasswordEmail(user.name || "friend", url);
      await sendTransactionalEmail({
        to: { email: user.email, name: user.name || undefined },
        subject: email.subject,
        html: email.html,
      });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      const email = verifyEmailEmail(user.name || "friend", url);
      await sendTransactionalEmail({
        to: { email: user.email, name: user.name || undefined },
        subject: email.subject,
        html: email.html,
      });
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 14,
    updateAge: 60 * 60 * 24,
  },
  user: {
    additionalFields: {
      role: { type: "string", required: false, defaultValue: "user", input: false },
      isSuspended: { type: "boolean", required: false, defaultValue: false, input: false },
      isPresenter: { type: "boolean", required: false, defaultValue: false, input: false },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          // Roles/privileges are strictly server-assigned; public registration is always a normal user.
          return {
            data: { ...user, role: "user" as UserRole, isSuspended: false, isPresenter: false },
          };
        },
      },
    },
  },
});

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  role: UserRole;
  isPresenter: boolean;
  presenterId: string | null;
  isSuspended: boolean;
  createdAt?: Date | string;
};

export async function getCurrentUser(): Promise<SessionUser | null> {
  // Keep Next's request-time signal outside the auth error handler. Swallowing
  // this error makes a per-request session lookup look statically renderable.
  const requestHeaders = await headers();
  try {
    const session = await auth.api.getSession({ headers: requestHeaders });
    if (!session?.user) return null;
    const u = session.user as unknown as Record<string, unknown>;
    if (u.isSuspended === true) return null;
    const role: UserRole = u.role === "admin" || u.role === "super_admin" ? u.role : "user";
    const userId = String(session.user.id);
    const [presenter] = await db
      .select({ id: presenters.id })
      .from(presenters)
      .where(eq(presenters.userId, userId))
      .limit(1);
    const isPresenter = Boolean(u.isPresenter) || Boolean(presenter);
    return {
      id: userId,
      name: session.user.name,
      email: session.user.email,
      image: session.user.image,
      role,
      isPresenter,
      presenterId: presenter?.id ?? null,
      isSuspended: false,
      createdAt: session.user.createdAt,
    };
  } catch (error) {
    console.error("[auth] getSession failed", error);
    return null;
  }
}
