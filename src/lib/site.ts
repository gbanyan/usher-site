/**
 * Site URL for absolute URLs (canonical, OG, JSON-LD).
 * SITE_URL is preferred; NEXT_PUBLIC_SITE_URL is a transitional fallback.
 * Trailing slashes are stripped so paths can be appended safely.
 */
export function getSiteUrl(): string {
  const url =
    process.env.SITE_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "http://localhost:4321";
  return url.replace(/\/+$/, "");
}

/**
 * The one rule for turning a site path into an absolute URL (og:image,
 * JSON-LD, breadcrumbs). Values that already carry an http(s) scheme, such as
 * admin-uploaded images on the CMS host, are returned unchanged.
 */
export function absoluteUrl(pathOrUrl: string): string {
  if (/^https?:\/\//.test(pathOrUrl)) return pathOrUrl;
  return `${getSiteUrl()}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;
}
