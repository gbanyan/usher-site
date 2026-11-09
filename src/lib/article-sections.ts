import type { ContentType } from "./types";

/**
 * The article section catalogue: which section an article belongs to, its
 * canonical URL, and which articles a section or listing holds. Every rule
 * about story/guides curation lives here; pages, cards, the sitemap and the
 * navigation ask this module instead of inspecting categories themselves.
 * See GLOSSARY.md for Section, Listing, Curated category and Canonical URL.
 *
 * Pure: no CMS access. Callers fetch the article lists and pass them in.
 * Keep imports type-only so scripts/*.mjs can import this file under Node.
 */

export type ArticleSectionType =
  | "blog"
  | "notice"
  | "related_news"
  | "story"
  | "guides";

export type ArticleListingType = "news" | "story" | "guides" | "related_news";

/** CMS content types that are articles (public documents are not). */
export type ArticleContentType = "blog" | "notice" | "related_news";

export const ARTICLE_CONTENT_TYPES: readonly ArticleContentType[] = ["blog", "notice", "related_news"];

export interface ArticleSectionConfig {
  label: string;
  /** Detail page prefix: canonical URLs are `${path}/${slug}`. */
  path: string;
  fallbackDescription: string;
  relatedHeading: string;
  listing: ArticleListingType;
}

export interface ArticleListingConfig {
  label: string;
  path: string;
  description: string;
  emptyText: string;
}

export const ARTICLE_LISTINGS: Record<ArticleListingType, ArticleListingConfig> = {
  news: {
    label: "活動與公告",
    path: "/news",
    description: "協會活動紀錄、會務公告與倡議進度",
    emptyText: "目前沒有活動與公告",
  },
  story: {
    label: "病友故事",
    path: "/story",
    description: "病友與家屬的真實經驗分享",
    emptyText: "目前沒有故事文章",
  },
  guides: {
    label: "建議與指引",
    path: "/guides",
    description: "尤塞氏症相關照護、資源與實務建議",
    emptyText: "目前沒有建議與指引文章",
  },
  related_news: {
    label: "相關報導",
    path: "/related-news",
    description: "與尤塞氏症相關的新聞報導與媒體報導",
    emptyText: "目前沒有相關報導",
  },
};

export const ARTICLE_SECTION_CONFIG: Record<ArticleSectionType, ArticleSectionConfig> = {
  blog: {
    label: "部落格",
    path: "/blog",
    fallbackDescription: "協會成員分享的生活經驗與心得",
    relatedHeading: "相關文章",
    listing: "news",
  },
  notice: {
    label: "事務公告",
    path: "/notice",
    fallbackDescription: "協會重要公告與通知事項",
    relatedHeading: "相關公告",
    listing: "news",
  },
  related_news: {
    label: "相關報導",
    path: "/related-news",
    fallbackDescription: ARTICLE_LISTINGS.related_news.description,
    relatedHeading: "相關報導",
    listing: "related_news",
  },
  story: {
    label: "病友故事",
    path: "/story",
    fallbackDescription: ARTICLE_LISTINGS.story.description,
    relatedHeading: "相關文章",
    listing: "story",
  },
  guides: {
    label: "建議與指引",
    path: "/guides",
    fallbackDescription: ARTICLE_LISTINGS.guides.description,
    relatedHeading: "相關文章",
    listing: "guides",
  },
};

/** Curated categories in precedence order: the first one an article carries wins. */
const CURATED_SECTIONS = ["guides", "story"] as const;

interface Classifiable {
  content_type: ContentType;
  categories?: { slug: string }[];
}

function categorySlugs(article: Classifiable): string[] {
  return article.categories?.map((category) => category.slug) ?? [];
}

/** The one section an article belongs to. Throws for public documents. */
export function sectionOf(article: Classifiable): ArticleSectionType {
  switch (article.content_type) {
    case "notice":
    case "related_news":
      return article.content_type;
    case "blog": {
      const slugs = categorySlugs(article);
      return CURATED_SECTIONS.find((curated) => slugs.includes(curated)) ?? "blog";
    }
    default:
      throw new Error(`content type "${article.content_type}" is not an article section`);
  }
}

/** The only URL an article is built at, linked from and listed under. */
export function canonicalPath(article: Classifiable & { slug: string }): string {
  return `${ARTICLE_SECTION_CONFIG[sectionOf(article)].path}/${article.slug}`;
}

/** True when a blog article carries more than one curated category (guides wins). */
export function hasCuratedConflict(article: Classifiable): boolean {
  if (article.content_type !== "blog") return false;
  const slugs = categorySlugs(article);
  return CURATED_SECTIONS.filter((curated) => slugs.includes(curated)).length > 1;
}

/** Articles whose section is `section`, in their original order. */
export function articlesInSection<T extends Classifiable>(section: ArticleSectionType, articles: T[]): T[] {
  return articles.filter((article) => sectionOf(article) === section);
}

function publishedTime(article: { published_at?: string | null }): number {
  return article.published_at ? new Date(article.published_at).getTime() : 0;
}

/**
 * Articles shown on a listing page. Single-section listings keep the CMS order
 * (pinned first, then newest). 活動與公告 merges two CMS lists, so it is
 * re-sorted newest first (undated last); pins do not apply across the merge.
 */
export function articlesInListing<T extends Classifiable & { published_at?: string | null }>(
  listing: ArticleListingType,
  articles: T[]
): T[] {
  const members = articles.filter((article) => ARTICLE_SECTION_CONFIG[sectionOf(article)].listing === listing);
  return listing === "news" ? members.sort((a, b) => publishedTime(b) - publishedTime(a)) : members;
}

/** The listing that breadcrumbs and "back" links of a section point to. */
export function listingOf(section: ArticleSectionType): ArticleListingConfig {
  return ARTICLE_LISTINGS[ARTICLE_SECTION_CONFIG[section].listing];
}

/**
 * Detail path prefixes that belong to the listing at `listingPath`
 * (e.g. /news owns /blog and /notice), for navigation highlighting.
 */
export function sectionPathsOfListing(listingPath: string): string[] {
  return Object.values(ARTICLE_SECTION_CONFIG)
    .filter((section) => ARTICLE_LISTINGS[section.listing].path === listingPath)
    .map((section) => section.path);
}

/**
 * Related articles shown under a detail page. Curated sections only link to
 * their own section; other sections keep the CMS related set.
 */
export function relatedArticles<T extends Classifiable>(section: ArticleSectionType, related: T[]): T[] {
  return (CURATED_SECTIONS as readonly string[]).includes(section)
    ? articlesInSection(section, related)
    : related;
}
