import { readFile } from "node:fs/promises";
import path from "node:path";
import { createCmsClient, getCmsApiUrl, type CmsClient } from "./cms-client";
import {
  SNAPSHOT_FILES,
  attachmentUrl as snapshotAttachmentUrl,
  type CmsPageSlug,
} from "./snapshot-layout";
import type {
  ArticleDetailResponse,
  ArticleSummary,
  ContentType,
  HomepageData,
  OrganizationProfile,
  Page,
  PublicDocumentDetailResponse,
  PublicDocumentSummary,
} from "./types";

/**
 * The seam between the build and where CMS content comes from. Two adapters:
 * the live CMS over HTTP (production builds) and committed content-snapshots
 * (CI and offline builds). Both return raw CMS resources, unwrapped from
 * `{ data }` where the CMS wraps them; normalisation happens above the seam in
 * src/lib/api.ts. Every failure propagates: builds are all-or-nothing.
 */
export interface ContentSource {
  listArticles(type: ContentType): Promise<ArticleSummary[]>;
  getArticle(slug: string): Promise<ArticleDetailResponse>;
  getPage(slug: CmsPageSlug): Promise<Page>;
  getHomepage(): Promise<HomepageData>;
  getOrganizationProfile(): Promise<OrganizationProfile>;
  listPublicDocuments(): Promise<PublicDocumentSummary[]>;
  getPublicDocument(slug: string): Promise<PublicDocumentDetailResponse>;
  /** Where readers download an article attachment from. */
  attachmentUrl(articleSlug: string, attachmentId: number, originalFilename?: string | null): string;
}

export function createHttpSource(client: CmsClient): ContentSource {
  return {
    listArticles: (type) => client.getAll<ArticleSummary>(`/articles?type=${type}`),
    getArticle: (slug) => client.get<ArticleDetailResponse>(`/articles/${slug}`),
    getPage: async (slug) => (await client.get<{ data: Page }>(`/pages/${slug}`)).data,
    getHomepage: () => client.get<HomepageData>("/homepage"),
    getOrganizationProfile: async () =>
      (await client.get<{ data: OrganizationProfile }>("/organization-profile")).data,
    listPublicDocuments: () => client.getAll<PublicDocumentSummary>("/public-documents"),
    getPublicDocument: (slug) => client.get<PublicDocumentDetailResponse>(`/public-documents/${slug}`),
    attachmentUrl: (articleSlug, attachmentId) =>
      `${client.apiUrl}/articles/${articleSlug}/attachments/${attachmentId}/download`,
  };
}

export function createSnapshotSource(dir: string): ContentSource {
  const read = async <T>(relativePath: string): Promise<T> =>
    JSON.parse(await readFile(path.join(dir, relativePath), "utf8")) as T;

  return {
    listArticles: async (type) =>
      (await read<{ data: ArticleSummary[] }>(SNAPSHOT_FILES.articleList(type))).data,
    getArticle: (slug) => read<ArticleDetailResponse>(SNAPSHOT_FILES.article(slug)),
    getPage: async (slug) => (await read<{ data: Page }>(SNAPSHOT_FILES.page(slug))).data,
    getHomepage: () => read<HomepageData>(SNAPSHOT_FILES.homepage),
    getOrganizationProfile: async () =>
      (await read<{ data: OrganizationProfile }>(SNAPSHOT_FILES.organizationProfile)).data,
    listPublicDocuments: async () =>
      (await read<{ data: PublicDocumentSummary[] }>(SNAPSHOT_FILES.publicDocumentList)).data,
    getPublicDocument: (slug) => read<PublicDocumentDetailResponse>(SNAPSHOT_FILES.publicDocument(slug)),
    attachmentUrl: snapshotAttachmentUrl,
  };
}

/** The adapter selected by CONTENT_SOURCE ("api" by default, or "snapshot"). */
export function contentSourceFromEnv(env: Record<string, string | undefined> = process.env): ContentSource {
  const mode = env.CONTENT_SOURCE || "api";
  if (mode === "snapshot") return createSnapshotSource(path.join(process.cwd(), "content-snapshots"));
  if (mode !== "api") throw new Error(`Unknown CONTENT_SOURCE "${mode}" (expected "api" or "snapshot").`);
  return createHttpSource(createCmsClient({ apiUrl: getCmsApiUrl(env), token: env.SITE_BUILD_TOKEN }));
}
