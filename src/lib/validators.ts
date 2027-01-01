import { z } from "zod";

export const uuidSchema = z.string().uuid();

const emptyToNull = (v: unknown) => (typeof v === "string" && !v.trim() ? null : v);

export const sermonStatusValues = ["draft", "pending_review", "changes_requested", "published", "rejected", "archived"] as const;

export const sermonSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(200),
  slug: z.string().trim().min(2).max(100).regex(/^[a-z0-9-]+$/).optional(),
  description: z.string().trim().max(5000).default(""),
  presenterId: uuidSchema.nullable().optional(),
  churchId: uuidSchema.nullable().optional(),
  venue: z.preprocess(emptyToNull, z.string().trim().max(200).nullable().optional()),
  sermonDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  publishedAt: z.string().datetime().nullable().optional(),
  language: z.string().trim().min(2).max(12).default("en"),
  coverAssetId: uuidSchema.nullable().optional(),
  audioAssetId: uuidSchema.nullable().optional(),
  videoAssetId: uuidSchema.nullable().optional(),
  durationSeconds: z.coerce.number().int().min(0).max(86_400).default(0),
  status: z.enum(sermonStatusValues).default("draft"),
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

export const countryCodeSchema = z.string().trim().regex(/^\+[1-9]\d{0,3}$/, "Invalid country code");
export const phoneNumberSchema = z.preprocess(
  emptyToNull,
  z.string().regex(/^\d{6,15}$/, "Phone number must contain 6–15 digits only").nullable().optional(),
);
export const optionalEmailSchema = z.preprocess(
  emptyToNull,
  z.string().trim().email("Enter a valid email address").max(180).nullable().optional(),
);

export const presenterSchema = z.object({
  name: z.string().trim().min(2).max(120),
  title: z.string().trim().max(120).default(""),
  primaryPhoneCode: countryCodeSchema.default("+263"),
  primaryPhone: phoneNumberSchema,
  secondaryPhoneCode: countryCodeSchema.default("+263"),
  secondaryPhone: phoneNumberSchema,
  email: optionalEmailSchema,
  district: z.preprocess(emptyToNull, z.string().trim().max(120).nullable().optional()),
  churchName: z.preprocess(emptyToNull, z.string().trim().max(160).nullable().optional()),
  biography: z.string().trim().max(4000).default(""),
  churchId: uuidSchema.nullable().optional(),
  photoAssetId: uuidSchema.nullable().optional(),
  userId: uuidSchema.nullable().optional(),
});

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(120),
  username: z.preprocess(emptyToNull, z.string().trim().min(2).max(60).regex(/^[a-z0-9._-]+$/i, "Username can use letters, numbers, dot, underscore or dash").nullable().optional()),
  bio: z.string().trim().max(2000).default(""),
  churchAffiliation: z.string().trim().max(160).default(""),
  country: z.string().trim().max(100).default(""),
  location: z.string().trim().max(160).default(""),
  phone: z.preprocess(emptyToNull, z.string().trim().max(40).nullable().optional()),
  image: z.preprocess(emptyToNull, z.string().trim().url().nullable().optional()),
  profileVisibility: z.object({
    bio: z.boolean().default(true),
    churchAffiliation: z.boolean().default(true),
    country: z.boolean().default(true),
    location: z.boolean().default(true),
    phone: z.boolean().default(false),
    email: z.boolean().default(false),
  }).default({ bio: true, churchAffiliation: true, country: true, location: true, phone: false, email: false }),
});

export const grantPresenterSchema = z.object({
  userId: uuidSchema,
  presenterId: uuidSchema.nullable().optional(),
  createPresenter: z.boolean().optional(),
  title: z.string().trim().max(120).optional(),
  churchId: uuidSchema.nullable().optional(),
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
