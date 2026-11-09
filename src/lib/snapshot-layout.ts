import type { ContentType } from "./types";

/**
 * Where each CMS resource lives inside content-snapshots/ and where snapshot
 * attachments live under public/. Shared by the snapshot writer
 * (scripts/snapshot-content.mjs), the snapshot content source
 * (src/lib/content-source.ts) and scripts/check-content-assets.mjs, so the
 * writer and the readers cannot drift.
 *
 * Files hold the raw CMS responses (list files are one merged page).
 * Keep this module free of value imports so Node can load it from scripts.
 */

/** CMS pages the site renders. Snapshot files are named by CMS slug. */
export const CMS_PAGE_SLUGS = ["about", "contact", "structure", "faq", "logo_represent"] as const;
export type CmsPageSlug = (typeof CMS_PAGE_SLUGS)[number];

/** CMS article types mirrored into the snapshot. */
export const SNAPSHOT_ARTICLE_TYPES: readonly ContentType[] = ["blog", "notice", "related_news"];

export const SNAPSHOT_FILES = {
  homepage: "homepage.json",
  organizationProfile: "organization-profile.json",
  page: (slug: CmsPageSlug) => `pages/${slug}.json`,
  articleList: (type: ContentType) => `articles/list-${type}.json`,
  article: (slug: string) => `articles/by-slug/${slug}.json`,
  publicDocumentList: "public-documents/list.json",
  publicDocument: (slug: string) => `public-documents/by-slug/${slug}.json`,
} as const;

/** Keep attachment file names stable across operating systems. */
export function sanitizeFilename(filename: string): string {
  return String(filename).replace(/[^A-Za-z0-9._-]+/g, "_");
}

/** Attachment path relative to public/ (where the snapshot writer saves it). */
export function attachmentFile(articleSlug: string, attachmentId: number, originalFilename?: string | null): string {
  return `attachments/${articleSlug}/${attachmentId}-${sanitizeFilename(originalFilename ?? "attachment")}`;
}

/** Public URL of a snapshot attachment. */
export function attachmentUrl(articleSlug: string, attachmentId: number, originalFilename?: string | null): string {
  return `/attachments/${encodeURIComponent(articleSlug)}/${attachmentId}-${sanitizeFilename(originalFilename ?? "attachment")}`;
}
