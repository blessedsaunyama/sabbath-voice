import { z } from "zod";

export const uuidSchema = z.string().uuid();

export const sermonSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(200),
  slug: z.string().trim().min(2).max(100).regex(/^[a-z0-9-]+$/).optional(),
  description: z.string().trim().max(5000).default(""),
  presenterId: uuidSchema.nullable().optional(),
  churchId: uuidSchema.nullable().optional(),
  sermonDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  publishedAt: z.string().datetime().nullable().optional(),
  language: z.string().trim().min(2).max(12).default("en"),
  coverAssetId: uuidSchema.nullable().optional(),
  audioAssetId: uuidSchema.nullable().optional(),
  videoAssetId: uuidSchema.nullable().optional(),
  durationSeconds: z.coerce.number().int().min(0).max(86_400).default(0),
  status: z.enum(["draft", "pending_review", "published", "archived"]).default("draft"),
  allowDownload: z.boolean().default(true),
  distributionLicense: z
    .enum(["all_rights_reserved", "cc_by", "cc_by_nc", "cc_by_sa", "public_domain"])
    .default("all_rights_reserved"),
  categoryIds: z.array(uuidSchema).max(12).default([]),
  bibleReferenceIds: z.array(uuidSchema).max(20).default([]),
  seriesId: uuidSchema.nullable().optional(),
  episodeNumber: z.coerce.number().int().min(1).max(999).nullable().optional(),
});

export type SermonInput = z.infer<typeof sermonSchema>;

export const presenterSchema = z.object({
  name: z.string().trim().min(2).max(120),
  title: z.string().trim().max(120).default(""),
  primaryContact: z.string().trim().max(180).nullable().optional(),
  secondaryContact: z.string().trim().max(180).nullable().optional(),
  district: z.string().trim().max(120).nullable().optional(),
  churchName: z.string().trim().max(160).nullable().optional(),
  biography: z.string().trim().max(4000).default(""),
  churchId: uuidSchema.nullable().optional(),
  photoAssetId: uuidSchema.nullable().optional(),
});

export const churchSchema = z.object({
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().max(4000).default(""),
  location: z.string().trim().max(200).default(""),
  city: z.string().trim().max(100).default(""),
  country: z.string().trim().max(100).default("Zimbabwe"),
  denomination: z.string().trim().max(120).default("Seventh-day Adventist"),
  website: z.string().url().nullable().optional(),
  logoAssetId: uuidSchema.nullable().optional(),
});

export const seriesSchema = z.object({
  title: z.string().trim().min(2).max(180),
  description: z.string().trim().max(4000).default(""),
  churchId: uuidSchema.nullable().optional(),
  coverAssetId: uuidSchema.nullable().optional(),
});

export const commentSchema = z.object({
  sermonId: uuidSchema,
  parentId: uuidSchema.nullable().optional(),
  body: z.string().trim().min(2, "Comment is too short").max(2000),
});

export const reportSchema = z.object({
  targetType: z.enum(["comment", "sermon"]),
  targetId: uuidSchema,
  reason: z.string().trim().min(3).max(120),
  details: z.string().trim().max(1000).default(""),
});

export const uploadRequestSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  contentType: z.string().trim().min(3).max(100),
  sizeBytes: z.coerce.number().int().positive(),
  kind: z.enum(["audio", "video", "image"]).optional(),
});

export const progressSchema = z.object({
  positionSeconds: z.coerce.number().int().min(0).max(86_400),
  durationSeconds: z.coerce.number().int().min(0).max(86_400).default(0),
  completed: z.boolean().optional(),
});

export const playlistSchema = z.object({
  title: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).default(""),
  isPublic: z.boolean().default(false),
});
