ALTER TYPE "public"."sermon_status" ADD VALUE IF NOT EXISTS 'changes_requested';
ALTER TYPE "public"."sermon_status" ADD VALUE IF NOT EXISTS 'rejected';

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "username" text,
  ADD COLUMN IF NOT EXISTS "bio" text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "church_affiliation" text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "country" text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "location" text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "phone" text,
  ADD COLUMN IF NOT EXISTS "is_presenter" boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "profile_visibility" jsonb NOT NULL DEFAULT '{"bio":true,"churchAffiliation":true,"country":true,"location":true,"phone":false,"email":false}'::jsonb;

CREATE UNIQUE INDEX IF NOT EXISTS "users_username_idx" ON "users" ("username") WHERE "username" IS NOT NULL;

ALTER TABLE "presenters"
  ADD COLUMN IF NOT EXISTS "user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "presenters_user_id_idx" ON "presenters" ("user_id") WHERE "user_id" IS NOT NULL;

ALTER TABLE "sermons"
  ADD COLUMN IF NOT EXISTS "submitted_at" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "reviewed_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "reviewed_at" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "review_note" text NOT NULL DEFAULT '';
