import { sectionPathsOfListing } from "./article-sections";

function isWithin(prefix: string, pathname: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isNavHrefActive(href: string, pathname: string): boolean {
  // A listing also owns its sections' detail pages (/news owns /blog, /notice).
  return [href, ...sectionPathsOfListing(href)].some((prefix) =>
    isWithin(prefix, pathname)
  );
}

/**
 * Map a built-file pathname (build.format "file" emits /about.html) to the
 * public route path: /about.html -> /about, /index.html -> /.
 */
export function toRoutePath(pathname: string): string {
  const stripped = pathname.replace(/\.html$/, "");
  if (stripped === "/index" || stripped === "") return "/";
  return stripped.replace(/\/index$/, "") || "/";
}
