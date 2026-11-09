import type {
  ArticleDetailResponse,
  ArticleSummary,
  HomepageData,
  OrganizationProfile,
  Page,
  PublicDocumentDetailResponse,
  PublicDocumentSummary,
} from "./types";
import { ARTICLE_CONTENT_TYPES, articlesInSection, type ArticleContentType } from "./article-sections";
import { contentSourceFromEnv, type ContentSource } from "./content-source";
import type { CmsPageSlug } from "./snapshot-layout";
import { normalizeArticleSummary } from "./transform";

/**
 * Build-time content for pages. Reads through the content source selected by
 * CONTENT_SOURCE (live CMS or committed snapshots, see content-source.ts) and
 * normalises what pages consume. Every failure propagates so a broken CMS can
 * never publish a half-empty site.
 */

let source: ContentSource | undefined;

// Chosen lazily so tests and build-time overrides can set the environment first.
function content(): ContentSource {
  source ??= contentSourceFromEnv();
  return source;
}

export async function getAllArticles(params: { type: ArticleContentType }): Promise<ArticleSummary[]> {
  return (await content().listArticles(params.type)).map(normalizeArticleSummary);
}

/**
 * The Chinese story collection shown on the English entry page until English
 * stories exist; kept separate so an English CMS translation can take
 * precedence later without changing the Chinese pages.
 */
export async function getChineseStoryFallbackArticles(): Promise<ArticleSummary[]> {
  return articlesInSection("story", await getAllArticles({ type: "blog" }));
}

const isArticle = (item: { content_type: string }) =>
  (ARTICLE_CONTENT_TYPES as readonly string[]).includes(item.content_type);

export async function getArticle(slug: string): Promise<ArticleDetailResponse> {
  const res = await content().getArticle(slug);
  return {
    ...res,
    data: normalizeArticleSummary(res.data),
    // Related cards link by section; a legacy document-type item has none.
    related: (res.related ?? []).filter(isArticle).map(normalizeArticleSummary),
  };
}

export function getPage(slug: CmsPageSlug): Promise<Page> {
  return content().getPage(slug);
}

export async function getHomepage(): Promise<HomepageData> {
  const data = await content().getHomepage();
  return {
    ...data,
    featured: (data.featured ?? []).map(normalizeArticleSummary),
    latest_blog: (data.latest_blog ?? []).map(normalizeArticleSummary),
    latest_notice: (data.latest_notice ?? []).map(normalizeArticleSummary),
    latest_document: (data.latest_document ?? []).map(normalizeArticleSummary),
    latest_related_news: (data.latest_related_news ?? []).map(normalizeArticleSummary),
  };
}

export function getOrganizationProfile(): Promise<OrganizationProfile> {
  return content().getOrganizationProfile();
}

export function getAllPublicDocuments(): Promise<PublicDocumentSummary[]> {
  return content().listPublicDocuments();
}

export function getPublicDocument(slug: string): Promise<PublicDocumentDetailResponse> {
  return content().getPublicDocument(slug);
}

export function getAttachmentDownloadUrl(
  articleSlug: string,
  attachmentId: number,
  originalFilename?: string | null
): string {
  return content().attachmentUrl(articleSlug, attachmentId, originalFilename);
}
