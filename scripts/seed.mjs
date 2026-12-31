import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { Pool } from "pg";
import { hashPassword } from "better-auth/crypto";

for (const file of [".env.local", ".env"]) {
  try {
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      const match = /^([A-Z0-9_]+)\s*=\s*(.*)$/.exec(line.trim());
      if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
    }
  } catch {
    // Environment files are optional when variables are already exported.
  }
}

const connectionString = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.SEED_ADMIN_PASSWORD;

if (!connectionString) throw new Error("Set DATABASE_URL_UNPOOLED or DATABASE_URL before seeding.");
if (!email || !email.includes("@")) throw new Error("Set a valid SEED_ADMIN_EMAIL before seeding an admin account.");
if (!password || password.length < 8 || password.length > 128) {
  throw new Error("SEED_ADMIN_PASSWORD must be 8–128 characters.");
}

const pool = new Pool({ connectionString, max: 1, connectionTimeoutMillis: 10_000 });
const client = await pool.connect();
let seededDemoItems = 0;

try {
  const passwordHash = await hashPassword(password);
  const now = new Date();
  await client.query("BEGIN");

  const existing = await client.query("SELECT id FROM users WHERE email = $1 LIMIT 1", [email]);
  const userId = existing.rows[0]?.id ?? randomUUID();
  if (existing.rows.length) {
    await client.query(
      "UPDATE users SET name = $2, role = 'admin', is_suspended = false, email_verified = true, updated_at = $3 WHERE id = $1",
      [userId, "Admin 123", now],
    );
    await client.query("DELETE FROM sessions WHERE user_id = $1", [userId]);
  } else {
    await client.query(
      "INSERT INTO users (id, name, email, email_verified, role, is_suspended, created_at, updated_at) VALUES ($1, $2, $3, true, 'admin', false, $4, $4)",
      [userId, "Admin 123", email, now],
    );
  }

  const account = await client.query(
    "SELECT id FROM accounts WHERE user_id = $1 AND provider_id = 'credential' LIMIT 1",
    [userId],
  );
  if (account.rows.length) {
    await client.query(
      "UPDATE accounts SET account_id = $2, password = $3, updated_at = $4 WHERE id = $1",
      [account.rows[0].id, userId, passwordHash, now],
    );
  } else {
    await client.query(
      "INSERT INTO accounts (id, account_id, provider_id, user_id, password, created_at, updated_at) VALUES ($1, $2, 'credential', $5, $3, $4, $4)",
      [randomUUID(), userId, passwordHash, now, userId],
    );
  }

  if (process.env.SEED_DEMO_CONTENT === "true") {
    const presenter = await client.query(
      `INSERT INTO presenters (name, slug, title, contact, biography)
       VALUES ('TEST ONLY · Pastor Directory Example', 'test-only-pastor-directory', 'Sample pastor', NULL,
         'Test record for the pastor directory and sermon search. This is not a real pastor.')
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
    );
    const examples = [
      ["test-only-sermon-search-hope", "TEST ONLY · Finding Hope (search example)", "2026-11-02"],
      ["test-only-sermon-search-study", "TEST ONLY · Sabbath Study (search example)", "2026-12-05"],
      ["test-only-sermon-search-faith", "TEST ONLY · Faith for the Journey (search example)", "2026-12-12"],
    ];
    for (const [slug, title, sermonDate] of examples) {
      const result = await client.query(
        `INSERT INTO sermons (title, slug, description, presenter_id, sermon_date, language, status, created_by)
         VALUES ($1, $2, 'TEST ONLY draft. Attach real audio before publishing; this record has no sermon audio.', $3, $4, 'en', 'draft', $5)
         ON CONFLICT (slug) DO NOTHING`,
        [title, slug, presenter.rows[0].id, sermonDate, userId],
      );
      seededDemoItems += result.rowCount ?? 0;
    }
  }

  await client.query("COMMIT");
  console.log(`Admin account ready: ${email} (role: admin).`);
  if (process.env.SEED_DEMO_CONTENT === "true") {
    console.log(`Added ${seededDemoItems} TEST ONLY draft sermon(s) for dashboard search and pastor selection.`);
  }
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  console.error("Admin seed failed:", error);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
