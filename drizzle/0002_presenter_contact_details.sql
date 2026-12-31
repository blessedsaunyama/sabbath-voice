ALTER TABLE "presenters" RENAME COLUMN "contact" TO "primary_contact";--> statement-breakpoint
ALTER TABLE "presenters" ADD COLUMN "secondary_contact" text;--> statement-breakpoint
ALTER TABLE "presenters" ADD COLUMN "district" text;--> statement-breakpoint
ALTER TABLE "presenters" ADD COLUMN "church_name" text;
