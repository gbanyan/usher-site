import type { PublicDocumentSummary } from "./types";

/**
 * Pure data transforms used by the content module and pages.
 * No server-only imports, no filesystem, no environment access — everything
 * the mapping needs is passed in explicitly.
 */

export function normalizeFeaturedImageUrl(url: string | null): string | null {
  if (!url) return null;

  if (url.startsWith("/migrated-images/")) {
    return `/images/${url.slice("/migrated-images/".length)}`;
  }

  if (url.startsWith("migrated-images/")) {
    return `/images/${url.slice("migrated-images/".length)}`;
  }

  return url;
}

export function normalizeArticleSummary<T extends { featured_image_url: string | null }>(
  article: T
): T {
  return {
    ...article,
    featured_image_url: normalizeFeaturedImageUrl(article.featured_image_url),
  };
}

const DONATION_PLACEHOLDER_PATTERN = /待建立金流/;

/**
 * The CMS contact copy carries a “（待建立金流）” placeholder until real
 * donation information is authored. When the placeholder is present, drop the
 * placeholder markdown section so the page can render a structured donation
 * card instead of patching the account number into the copy.
 */
export function extractContactContent(content: string): {
  content: string;
  donationPending: boolean;
} {
  const donationPending = DONATION_PLACEHOLDER_PATTERN.test(content);
  if (!donationPending) {
    return { content, donationPending: false };
  }

  const withoutDonationSection = content
    .split(/^#{1,6}\s*捐款管道/m)[0]
    .trim();
  return { content: withoutDonationSection, donationPending: true };
}

/**
 * When a document's content last changed. The record's own updated_at is not
 * reliable (older CMS releases bumped it on every view/download), so prefer
 * the current version's upload date.
 */
export function getDocumentUpdatedAt(
  document:
    | Pick<PublicDocumentSummary, "published_at" | "updated_at" | "current_version">
    | null
    | undefined
): string | null {
  if (!document) return null;
  return (
    document.current_version?.uploaded_at ||
    document.published_at ||
    document.updated_at ||
    null
  );
}
