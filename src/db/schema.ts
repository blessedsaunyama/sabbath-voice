import {
  bigint,
  boolean,
  customType,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/** PostgreSQL tsvector column managed by a GENERATED ALWAYS AS (...) STORED expression. */
const tsvector = customType<{ data: string }>({
  dataType() {
    return "tsvector";
  },
});

export const userRoleEnum = pgEnum("user_role", [
  "super_admin",
  "admin",
  "user",
]);

export const sermonStatusEnum = pgEnum("sermon_status", [
  "draft",
  "pending_review",
  "changes_requested",
  "published",
  "rejected",
  "archived",
]);

export const mediaKindEnum = pgEnum("media_kind", ["audio", "video", "image"]);
export const mediaStatusEnum = pgEnum("media_status", ["pending", "uploaded", "verified", "failed", "deleted"]);
export const commentStatusEnum = pgEnum("comment_status", ["pending", "approved", "rejected", "removed"]);
export const reportStatusEnum = pgEnum("report_status", ["open", "reviewing", "resolved", "dismissed"]);

export type UserRole = (typeof userRoleEnum.enumValues)[number];
export type SermonStatus = (typeof sermonStatusEnum.enumValues)[number];

// ─── IDENTITY ──────────────────────────────────────────────────────────────

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    username: text("username"),
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),
    bio: text("bio").notNull().default(""),
    churchAffiliation: text("church_affiliation").notNull().default(""),
    country: text("country").notNull().default(""),
    location: text("location").notNull().default(""),
    phone: text("phone"),
    role: userRoleEnum("role").notNull().default("user"),
    isPresenter: boolean("is_presenter").notNull().default(false),
    isSuspended: boolean("is_suspended").notNull().default(false),
    profileVisibility: jsonb("profile_visibility")
      .$type<{ bio: boolean; churchAffiliation: boolean; country: boolean; location: boolean; phone: boolean; email: boolean }>()
      .notNull()
      .default({ bio: true, churchAffiliation: true, country: true, location: true, phone: false, email: false }),
    notificationPreferences: jsonb("notification_preferences")
      .$type<{ newSeries?: boolean; comments?: boolean; weeklyDigest?: boolean }>()
      .notNull()
      .default({ newSeries: true, comments: true, weeklyDigest: false }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("users_role_idx").on(t.role),
    uniqueIndex("users_username_idx").on(t.username),
  ]
);

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
  },
  (t) => [index("sessions_user_id_idx").on(t.userId)]
);

export const accounts = pgTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("accounts_user_id_idx").on(t.userId)]
);

export const verifications = pgTable("verifications", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ─── MEDIA (declared before churches so FKs can reference it) ───────────────

export const mediaAssets = pgTable(
  "media_assets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    storageProvider: text("storage_provider").notNull(), // r2 | neon | local
    storageKey: text("storage_key").notNull(),
    bucket: text("bucket").notNull(),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: bigint("size_bytes", { mode: "number" }).notNull().default(0),
    kind: mediaKindEnum("kind").notNull(),
    status: mediaStatusEnum("status").notNull().default("pending"),
    durationSeconds: integer("duration_seconds"),
    checksum: text("checksum"),
    uploadedBy: uuid("uploaded_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("media_assets_storage_key_idx").on(t.storageProvider, t.storageKey),
    index("media_assets_status_idx").on(t.status),
    index("media_assets_uploaded_by_idx").on(t.uploadedBy),
  ]
);

// ─── IDENTITY cont. ────────────────────────────────────────────────────────

export const churches = pgTable(
  "churches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    description: text("description").notNull().default(""),
    logoAssetId: uuid("logo_asset_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    location: text("location").notNull().default(""),
    city: text("city").notNull().default(""),
    country: text("country").notNull().default("Zimbabwe"),
    denomination: text("denomination").notNull().default("Seventh-day Adventist"),
    website: text("website"),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("churches_country_idx").on(t.country)]
);

export const churchMembers = pgTable(
  "church_members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    churchId: uuid("church_id")
      .notNull()
      .references(() => churches.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("member"), // member | admin | pastor
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("church_members_user_church_idx").on(t.userId, t.churchId),
    index("church_members_church_idx").on(t.churchId),
  ]
);

// ─── CONTENT ───────────────────────────────────────────────────────────────

export const presenters = pgTable(
  "presenters",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull().default(""),
    primaryPhoneCode: text("primary_phone_code").notNull().default("+263"),
    primaryPhone: text("primary_phone"),
    secondaryPhoneCode: text("secondary_phone_code").notNull().default("+263"),
    secondaryPhone: text("secondary_phone"),
    email: text("email"),
    district: text("district"),
    churchName: text("church_name"),
    biography: text("biography").notNull().default(""),
    photoAssetId: uuid("photo_asset_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    churchId: uuid("church_id").references(() => churches.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("presenters_church_id_idx").on(t.churchId),
    uniqueIndex("presenters_user_id_idx").on(t.userId),
  ]
);

export const series = pgTable(
  "series",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    slug: text("slug").notNull().unique(),
    description: text("description").notNull().default(""),
    coverAssetId: uuid("cover_asset_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    creatorId: uuid("creator_id").references(() => users.id, { onDelete: "set null" }),
    churchId: uuid("church_id").references(() => churches.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("series_church_id_idx").on(t.churchId)]
);

export const sermons = pgTable(
  "sermons",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    slug: text("slug").notNull().unique(),
    description: text("description").notNull().default(""),
    presenterId: uuid("presenter_id").references(() => presenters.id, { onDelete: "set null" }),
    churchId: uuid("church_id").references(() => churches.id, { onDelete: "set null" }),
    venue: text("venue"),
    sermonDate: date("sermon_date"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    language: text("language").notNull().default("en"),
    coverAssetId: uuid("cover_asset_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    audioAssetId: uuid("audio_asset_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    videoAssetId: uuid("video_asset_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    durationSeconds: integer("duration_seconds").notNull().default(0),
    status: sermonStatusEnum("status").notNull().default("draft"),
    allowDownload: boolean("allow_download").notNull().default(true),
    distributionLicense: text("distribution_license").notNull().default("all_rights_reserved"),
    viewCount: integer("view_count").notNull().default(0),
    playCount: integer("play_count").notNull().default(0),
    likeCount: integer("like_count").notNull().default(0),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "set null" }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewNote: text("review_note").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    // Generated via SQL migration: to_tsvector('simple', title || ' ' || description)
    searchVector: tsvector("search_vector"),
  },
  (t) => [
    index("sermons_status_published_idx").on(t.status, t.publishedAt),
    index("sermons_presenter_idx").on(t.presenterId),
    index("sermons_church_idx").on(t.churchId),
    index("sermons_language_idx").on(t.language),
    index("sermons_created_by_idx").on(t.createdBy),
    index("sermons_search_vector_idx").using("gin", t.searchVector),
  ]
);

export const seriesEpisodes = pgTable(
  "series_episodes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seriesId: uuid("series_id")
      .notNull()
      .references(() => series.id, { onDelete: "cascade" }),
    sermonId: uuid("sermon_id")
      .notNull()
      .references(() => sermons.id, { onDelete: "cascade" }),
    episodeNumber: integer("episode_number").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("series_episodes_series_sermon_idx").on(t.seriesId, t.sermonId),
    uniqueIndex("series_episodes_series_number_idx").on(t.seriesId, t.episodeNumber),
    index("series_episodes_sermon_idx").on(t.sermonId),
  ]
);

// ─── DISCOVERY ─────────────────────────────────────────────────────────────

export const categories = pgTable("categories", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const sermonCategories = pgTable(
  "sermon_categories",
  {
    sermonId: uuid("sermon_id")
      .notNull()
      .references(() => sermons.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.sermonId, t.categoryId] })]
);

export const bibleReferences = pgTable(
  "bible_references",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    book: text("book").notNull(),
    chapter: integer("chapter").notNull(),
    verseStart: integer("verse_start").notNull(),
    verseEnd: integer("verse_end"),
    label: text("label").notNull(),
  },
  (t) => [uniqueIndex("bible_references_canonical_idx").on(t.book, t.chapter, t.verseStart, t.verseEnd)]
);

export const sermonBibleReferences = pgTable(
  "sermon_bible_references",
  {
    sermonId: uuid("sermon_id")
      .notNull()
      .references(() => sermons.id, { onDelete: "cascade" }),
    referenceId: uuid("reference_id")
      .notNull()
      .references(() => bibleReferences.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.sermonId, t.referenceId] })]
);

// ─── ENGAGEMENT ────────────────────────────────────────────────────────────

export const comments = pgTable(
  "comments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sermonId: uuid("sermon_id")
      .notNull()
      .references(() => sermons.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    parentId: uuid("parent_id"),
    body: text("body").notNull(),
    status: commentStatusEnum("status").notNull().default("approved"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("comments_sermon_status_idx").on(t.sermonId, t.status, t.createdAt),
    index("comments_user_idx").on(t.userId),
    index("comments_parent_idx").on(t.parentId),
  ]
);

export const likes = pgTable(
  "likes",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    sermonId: uuid("sermon_id")
      .notNull()
      .references(() => sermons.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.sermonId] })]
);

export const bookmarks = pgTable(
  "bookmarks",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    sermonId: uuid("sermon_id")
      .notNull()
      .references(() => sermons.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.sermonId] }), index("bookmarks_user_idx").on(t.userId)]
);

export const listeningProgress = pgTable(
  "listening_progress",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    sermonId: uuid("sermon_id")
      .notNull()
      .references(() => sermons.id, { onDelete: "cascade" }),
    positionSeconds: integer("position_seconds").notNull().default(0),
    durationSeconds: integer("duration_seconds").notNull().default(0),
    completed: boolean("completed").notNull().default(false),
    lastPlayedAt: timestamp("last_played_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("listening_progress_user_sermon_idx").on(t.userId, t.sermonId),
    index("listening_progress_last_played_idx").on(t.userId, t.lastPlayedAt),
  ]
);

export const playEvents = pgTable(
  "play_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    sermonId: uuid("sermon_id")
      .notNull()
      .references(() => sermons.id, { onDelete: "cascade" }),
    eventType: text("event_type").notNull().default("play"),
    positionSeconds: integer("position_seconds").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("play_events_sermon_idx").on(t.sermonId), index("play_events_created_idx").on(t.createdAt)]
);

export const playlists = pgTable(
  "playlists",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    isPublic: boolean("is_public").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("playlists_user_idx").on(t.userId)]
);

export const playlistItems = pgTable(
  "playlist_items",
  {
    playlistId: uuid("playlist_id")
      .notNull()
      .references(() => playlists.id, { onDelete: "cascade" }),
    sermonId: uuid("sermon_id")
      .notNull()
      .references(() => sermons.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.playlistId, t.sermonId] })]
);

// ─── MODERATION ────────────────────────────────────────────────────────────

export const reports = pgTable(
  "reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reporterId: uuid("reporter_id").references(() => users.id, { onDelete: "set null" }),
    targetType: text("target_type").notNull(), // comment | sermon
    targetId: uuid("target_id").notNull(),
    reason: text("reason").notNull(),
    details: text("details").notNull().default(""),
    status: reportStatusEnum("status").notNull().default("open"),
    reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "set null" }),
    resolution: text("resolution"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("reports_status_idx").on(t.status), index("reports_target_idx").on(t.targetType, t.targetId)]
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull().default(""),
    link: text("link"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.readAt)]
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    ipAddress: text("ip_address"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_logs_created_idx").on(t.createdAt), index("audit_logs_actor_idx").on(t.actorId)]
);
