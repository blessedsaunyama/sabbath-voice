ALTER TABLE "presenters" RENAME COLUMN "primary_contact" TO "primary_phone";--> statement-breakpoint
ALTER TABLE "presenters" RENAME COLUMN "secondary_contact" TO "secondary_phone";--> statement-breakpoint
ALTER TABLE "presenters" ADD COLUMN "primary_phone_code" text DEFAULT '+263' NOT NULL;--> statement-breakpoint
ALTER TABLE "presenters" ADD COLUMN "secondary_phone_code" text DEFAULT '+263' NOT NULL;--> statement-breakpoint
ALTER TABLE "presenters" ADD COLUMN "email" text;--> statement-breakpoint
ALTER TABLE "sermons" ADD COLUMN "venue" text;
