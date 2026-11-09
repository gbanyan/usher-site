/**
 * Article normalisation applied by the content module (src/lib/api.ts).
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
