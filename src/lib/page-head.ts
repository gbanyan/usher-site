import { ARTICLE_SECTION_CONFIG, type ArticleSectionType } from "./article-sections";
import { FACEBOOK_GROUP_URL, FALLBACK_ORGANIZATION_PROFILE, LINE_GROUP_URL, ORGANIZATION_NAME } from "./contact";
import { absoluteUrl, getSiteUrl } from "./site";
import { stripMarkdown } from "./utils";
import type { Article, OrganizationProfile, PublicDocument } from "./types";
import type { SiteLocale } from "./i18n";

/**
 * The page head: <meta>/Open Graph tags (PageMeta, rendered by Head.astro) and
 * schema.org JSON-LD. Pages that carry both get them from one builder
 * (buildArticleHead, buildDocumentHead), so the tags and the structured data
 * can never disagree on description, image or URL.
 */

/** Share image used when a page has none of its own. */
export const DEFAULT_SHARE_IMAGE = "/images/banner/hero-support.jpg";

export const ORGANIZATION_DESCRIPTION =
  "台灣尤塞氏症暨視聽弱協會致力於尤塞氏症（Usher Syndrome）及視聽雙重障礙者的支持與服務，提供病友交流、資源分享與權益倡導。";
const ZH_HOME_OG_DESCRIPTION =
  "台灣尤塞氏症暨視聽弱協會致力於尤塞氏症及視聽雙重障礙者的支持與服務，提供病友交流、資源分享與權益倡導。";
const EN_SITE_NAME = "Taiwan Usher Syndrome and Deafblind Association";
const EN_HOME_DESCRIPTION =
  "Supporting people with Usher syndrome and deafblind people through connection, resources, advocacy, and community.";
const DOCUMENT_FALLBACK_DESCRIPTION = "協會公開文件與下載";

export type JsonLdObject = Record<string, unknown>;

export interface PageMeta {
  title: string;
  /** When true, the layout must not append the site-name suffix. */
  absoluteTitle?: boolean;
  description: string;
  /** og:/twitter: description when production differs from the meta description. */
  ogDescription?: string;
  canonical: string;
  /** Emitted as og:url only when set (production omits it on /en). */
  ogUrl?: string;
  keywords?: string;
  /** Emitted only when set; production omits og:type on the zh-TW home page. */
  ogType?: "website" | "article";
  /** Site path or absolute URL; Head.astro makes it absolute with absoluteUrl(). */
  image: string;
  publishedTime?: string;
  /** og:locale / og:site_name are emitted only when set (production: /en only). */
  locale?: "zh_TW" | "en_US";
  siteName?: string;
  alternates?: Record<SiteLocale, string>;
  /** Emits <meta name="robots" content="noindex"> (production does this on its 404 page). */
  noindex?: boolean;
}

/** Head metadata plus the page's own JSON-LD, built from the same values. */
export interface PageHead {
  meta: PageMeta;
  jsonLd: JsonLdObject;
}

export type ArticleHeadInput = Pick<
  Article,
  | "title"
  | "meta_description"
  | "meta_keywords"
  | "excerpt"
  | "featured_image_url"
  | "published_at"
  | "author_name"
>;

export type DocumentHeadInput = Pick<PublicDocument, "title" | "summary" | "description">;

function pageUrl(pathname: string): string {
  return `${getSiteUrl()}${pathname}`;
}

function organizationRef(): JsonLdObject {
  return { "@type": "Organization", name: ORGANIZATION_NAME };
}

/**
 * Head of an article detail page: description falls back from the article's
 * meta description to its excerpt to the section's fallback description.
 */
export function buildArticleHead(
  article: ArticleHeadInput,
  section: ArticleSectionType,
  pathname: string
): PageHead {
  const url = pageUrl(pathname);
  const description = stripMarkdown(
    article.meta_description ||
      article.excerpt ||
      ARTICLE_SECTION_CONFIG[section].fallbackDescription
  );
  const image = absoluteUrl(article.featured_image_url || DEFAULT_SHARE_IMAGE);
  const published = article.published_at || undefined;

  return {
    meta: {
      title: article.title,
      description,
      canonical: url,
      ogUrl: url,
      keywords: article.meta_keywords || undefined,
      ogType: "article",
      image,
      publishedTime: published,
    },
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: article.title,
      description,
      url,
      image,
      datePublished: published,
      dateModified: published,
      author: article.author_name
        ? { "@type": "Person", name: article.author_name }
        : organizationRef(),
      publisher: {
        ...organizationRef(),
        logo: {
          "@type": "ImageObject",
          url: `${getSiteUrl()}/images/logo.png`,
        },
      },
    },
  };
}

/** Head of a public document detail page (/document/[slug]). */
export function buildDocumentHead(document: DocumentHeadInput, pathname: string): PageHead {
  const description = document.summary || document.description || DOCUMENT_FALLBACK_DESCRIPTION;

  return {
    meta: buildPageMetadata(document.title, description, pathname),
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: document.title,
      description,
      url: pageUrl(pathname),
      publisher: { ...organizationRef(), url: getSiteUrl() },
    },
  };
}

/**
 * Metadata for static pages (about, contact, listings, CMS pages).
 */
export function buildPageMetadata(
  title: string,
  description: string,
  pathname: string,
  options?: {
    image?: string;
    keywords?: string;
  }
): PageMeta {
  const url = pageUrl(pathname);
  return {
    title,
    description,
    canonical: url,
    ogUrl: url,
    keywords: options?.keywords || undefined,
    ogType: "website",
    image: options?.image || DEFAULT_SHARE_IMAGE,
  };
}

/**
 * Metadata for the zh-TW home page (/) and the English home page (/en).
 */
export function buildHomeMetadata(lang: SiteLocale): PageMeta {
  const siteUrl = getSiteUrl();

  if (lang === "en") {
    return {
      title: EN_SITE_NAME,
      absoluteTitle: true,
      description: EN_HOME_DESCRIPTION,
      canonical: `${siteUrl}/en`,
      ogType: "website",
      image: DEFAULT_SHARE_IMAGE,
      locale: "en_US",
      siteName: EN_SITE_NAME,
      alternates: { "zh-TW": siteUrl, en: `${siteUrl}/en` },
    };
  }

  return {
    title: ORGANIZATION_NAME,
    absoluteTitle: true,
    description: ORGANIZATION_DESCRIPTION,
    ogDescription: ZH_HOME_OG_DESCRIPTION,
    canonical: siteUrl,
    ogUrl: siteUrl,
    image: DEFAULT_SHARE_IMAGE,
  };
}

/** The site-wide Organization JSON-LD every page carries (from the CMS profile). */
export function getOrganizationSchema(
  profile: OrganizationProfile = FALLBACK_ORGANIZATION_PROFILE
): JsonLdObject {
  const siteUrl = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: profile.name,
    url: siteUrl,
    logo: `${siteUrl}/images/logo.png`,
    description: ORGANIZATION_DESCRIPTION,
    address: {
      "@type": "PostalAddress",
      addressCountry: "TW",
      streetAddress: profile.address,
    },
    sameAs: [LINE_GROUP_URL, FACEBOOK_GROUP_URL],
    email: profile.email,
    telephone: profile.phone,
    identifier: {
      "@type": "PropertyValue",
      propertyID: "統一編號",
      value: profile.tax_id,
    },
  };
}
