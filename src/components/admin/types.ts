export type AdminCounts = {
  sermons: number;
  published: number;
  drafts: number;
  pendingReview: number;
  changesRequested?: number;
  rejected?: number;
  presenters: number;
  churches: number;
  series: number;
  users: number;
  openReports: number;
  mediaAssets: number;
  bibleReferences: number;
  playEvents: number;
  bookmarks: number;
  likes: number;
  listeningProgress: number;
};

export type SermonRow = {
  id: string;
  title: string;
  slug: string;
  description: string;
  presenterId: string | null;
  churchId: string | null;
  venue: string | null;
  sermonDate: string | null;
  publishedAt: string | null;
  language: string;
  coverAssetId: string | null;
  audioAssetId: string | null;
  videoAssetId: string | null;
  durationSeconds: number;
  status: "draft" | "pending_review" | "changes_requested" | "published" | "rejected" | "archived";
  allowDownload: boolean;
  distributionLicense: string;
  viewCount: number;
  playCount: number;
  likeCount: number;
  createdAt: string;
  updatedAt: string;
};

export type PresenterRow = {
  id: string;
  userId?: string | null;
  name: string;
  slug: string;
  title: string;
  primaryPhoneCode: string;
  primaryPhone: string | null;
  secondaryPhoneCode: string;
  secondaryPhone: string | null;
  email: string | null;
  district: string | null;
  churchName: string | null;
  biography: string;
  photoAssetId: string | null;
  churchId: string | null;
};

export type ChurchRow = {
  id: string;
  name: string;
  slug: string;
  description: string;
  location: string;
  city: string;
  country: string;
  denomination: string;
  website: string | null;
  logoAssetId: string | null;
};

export type SeriesRow = {
  id: string;
  title: string;
  slug: string;
  description: string;
  coverAssetId: string | null;
  churchId: string | null;
  createdAt: string;
};

export type SeriesEpisodeRow = {
  id: string;
  seriesId: string;
  sermonId: string;
  episodeNumber: number;
};

export type CategoryRow = { id: string; name: string; slug: string; description: string; sortOrder: number };

export type UserRow = {
  id: string;
  name: string;
  email: string;
  role: "super_admin" | "admin" | "user";
  isPresenter?: boolean;
  isSuspended: boolean;
  createdAt: string;
};

export type ReportRow = {
  id: string;
  reporterId: string | null;
  targetType: string;
  targetId: string;
  reason: string;
  details: string;
  status: "open" | "reviewing" | "resolved" | "dismissed";
  resolution: string | null;
  createdAt: string;
};

export type CommentRow = {
  id: string;
  sermonId: string;
  userId: string;
  body: string;
  status: "pending" | "approved" | "rejected" | "removed";
  createdAt: string;
};

export type MediaRow = {
  id: string;
  storageProvider: string;
  storageKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  kind: "audio" | "video" | "image";
  status: string;
  uploadedBy: string | null;
  createdAt: string;
};

export type AuditRow = {
  id: string;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown>;
  ipAddress: string | null;
  createdAt: string;
};

export type AdminLists = {
  sermonRows: SermonRow[];
  presenterRows: PresenterRow[];
  churchRows: ChurchRow[];
  seriesRows: SeriesRow[];
  categoryRows: CategoryRow[];
  userRows: UserRow[];
  reportRows: ReportRow[];
  mediaRows: MediaRow[];
};

export type OverviewPayload = {
  counts: AdminCounts;
  recentAudit: AuditRow[];
  lists: AdminLists;
};
