import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ARTICLE_SECTION_CONFIG, type ArticleSectionType } from "./article-sections";
import { FACEBOOK_GROUP_URL, LINE_GROUP_URL } from "./contact";
import {
  buildArticleHead,
  buildDocumentHead,
  buildHomeMetadata,
  buildPageMetadata,
  getOrganizationSchema,
  type ArticleHeadInput,
  type PageHead,
} from "./page-head";

const SITE = "https://www.usher.org.tw";

beforeEach(() => {
  vi.stubEnv("SITE_URL", SITE);
});
afterEach(() => vi.unstubAllEnvs());

function article(overrides: Partial<ArticleHeadInput> = {}): ArticleHeadInput {
  return {
    title: "文章",
    meta_description: null,
    meta_keywords: null,
    excerpt: "",
    featured_image_url: null,
    published_at: "2026-01-01",
    author_name: null,
    ...overrides,
  };
}

/** The tags and the structured data must never disagree. */
function expectAgreement({ meta, jsonLd }: PageHead) {
  expect(jsonLd.description).toBe(meta.description);
  expect(jsonLd.url).toBe(meta.canonical);
  expect(meta.ogUrl).toBe(meta.canonical);
  if ("image" in jsonLd) expect(jsonLd.image).toBe(meta.image);
}

describe("buildArticleHead", () => {
  const sections = Object.keys(ARTICLE_SECTION_CONFIG) as ArticleSectionType[];

  it.each(sections)("%s: falls back to the section description and default image", (section) => {
    const head = buildArticleHead(article(), section, `/x/${section}`);
    expectAgreement(head);
    expect(head.meta.description).toBe(ARTICLE_SECTION_CONFIG[section].fallbackDescription);
    expect(head.meta.image).toBe(`${SITE}/images/banner/hero-support.jpg`);
    expect(head.meta.canonical).toBe(`${SITE}/x/${section}`);
    expect(head.jsonLd["@type"]).toBe("Article");
  });

  it("prefers meta description over excerpt and strips markdown", () => {
    const head = buildArticleHead(
      article({ meta_description: "**粗體** 與 [連結](https://x.test)", excerpt: "摘要" }),
      "blog",
      "/blog/a"
    );
    expectAgreement(head);
    expect(head.meta.description).not.toMatch(/[*\[\]()]/);
    expect(head.meta.description).toContain("粗體");
    expect(head.meta.description).not.toContain("摘要");
  });

  it("uses the excerpt when there is no meta description", () => {
    const head = buildArticleHead(article({ excerpt: "摘要" }), "notice", "/notice/a");
    expectAgreement(head);
    expect(head.meta.description).toBe("摘要");
  });

  it("makes a site-relative featured image absolute", () => {
    const head = buildArticleHead(article({ featured_image_url: "/images/a.jpg" }), "story", "/story/a");
    expectAgreement(head);
    expect(head.meta.image).toBe(`${SITE}/images/a.jpg`);
  });

  it("keeps an absolute featured image (admin uploads on the CMS host)", () => {
    const url = "https://member.usher.org.tw/storage/articles/images/a.jpg";
    const head = buildArticleHead(article({ featured_image_url: url }), "guides", "/guides/a");
    expectAgreement(head);
    expect(head.meta.image).toBe(url);
  });

  it("carries keywords, publication date and author", () => {
    const head = buildArticleHead(
      article({ meta_keywords: "k1,k2", author_name: "王小明" }),
      "related_news",
      "/related-news/a"
    );
    expect(head.meta.keywords).toBe("k1,k2");
    expect(head.meta.ogType).toBe("article");
    expect(head.meta.publishedTime).toBe("2026-01-01");
    expect(head.jsonLd.datePublished).toBe("2026-01-01");
    expect(head.jsonLd.author).toEqual({ "@type": "Person", name: "王小明" });
  });

  it("credits the association when there is no author", () => {
    const head = buildArticleHead(article({ published_at: null }), "blog", "/blog/a");
    expect(head.jsonLd.author).toEqual({ "@type": "Organization", name: "台灣尤塞氏症暨視聽弱協會" });
    expect(head.meta.publishedTime).toBeUndefined();
    expect(head.jsonLd.datePublished).toBeUndefined();
  });
});

describe("buildDocumentHead", () => {
  it.each([
    [{ summary: "摘要", description: "說明" }, "摘要"],
    [{ summary: null, description: "說明" }, "說明"],
    [{ summary: null, description: null }, "協會公開文件與下載"],
  ])("description from %o", (fields, expected) => {
    const head = buildDocumentHead({ title: "章程", ...fields }, "/document/charter");
    expectAgreement(head);
    expect(head.meta.description).toBe(expected);
    expect(head.meta.title).toBe("章程");
    expect(head.jsonLd.name).toBe("章程");
    expect(head.jsonLd["@type"]).toBe("WebPage");
    expect(head.meta.canonical).toBe(`${SITE}/document/charter`);
  });
});

describe("buildPageMetadata", () => {
  it("returns canonical from SITE_URL + path", () => {
    expect(buildPageMetadata("常見問題", "desc", "/faq").canonical).toBe(`${SITE}/faq`);
  });
  it("falls back to NEXT_PUBLIC_SITE_URL", () => {
    vi.stubEnv("SITE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://old.example");
    expect(buildPageMetadata("t", "d", "/faq").canonical).toBe("https://old.example/faq");
  });
  it("normal pages emit og:url and og:type but no locale/site name", () => {
    const meta = buildPageMetadata("創立目的", "d", "/about");
    expect(meta.ogUrl).toBe(`${SITE}/about`);
    expect(meta.ogType).toBe("website");
    expect(meta.locale).toBeUndefined();
    expect(meta.siteName).toBeUndefined();
    expect(meta.alternates).toBeUndefined();
  });
});

describe("buildHomeMetadata", () => {
  it("en: absolute title, locale, site name, alternates, no og:url", () => {
    const meta = buildHomeMetadata("en");
    expect(meta.title).toBe("Taiwan Usher Syndrome and Deafblind Association");
    expect(meta.absoluteTitle).toBe(true);
    expect(meta.locale).toBe("en_US");
    expect(meta.siteName).toBe("Taiwan Usher Syndrome and Deafblind Association");
    expect(meta.ogType).toBe("website");
    expect(meta.ogUrl).toBeUndefined();
    expect(meta.canonical).toBe(`${SITE}/en`);
    expect(meta.alternates).toEqual({ "zh-TW": SITE, en: `${SITE}/en` });
  });
  it("zh-TW: bare absolute title, no trailing slash, production-only tags", () => {
    const meta = buildHomeMetadata("zh-TW");
    expect(meta.title).toBe("台灣尤塞氏症暨視聽弱協會");
    expect(meta.absoluteTitle).toBe(true);
    expect(meta.canonical).toBe(SITE);
    expect(meta.ogUrl).toBe(SITE);
    expect(meta.description).toContain("（Usher Syndrome）");
    expect(meta.ogDescription).toBeDefined();
    expect(meta.ogDescription).not.toContain("Usher Syndrome");
    expect(meta.ogType).toBeUndefined();
    expect(meta.locale).toBeUndefined();
    expect(meta.siteName).toBeUndefined();
    expect(meta.alternates).toBeUndefined();
  });
});

describe("getOrganizationSchema", () => {
  it("links the community groups without the invite tracking query", () => {
    expect(getOrganizationSchema().sameAs).toEqual([LINE_GROUP_URL, FACEBOOK_GROUP_URL]);
    expect(LINE_GROUP_URL).not.toContain("?");
  });
  it("takes name and contact details from the CMS profile", () => {
    const schema = getOrganizationSchema({
      name: "CMS 名稱",
      address: "地址",
      tax_id: "1",
      email: "a@b.test",
      phone: "02",
    });
    expect(schema.name).toBe("CMS 名稱");
    expect(schema.email).toBe("a@b.test");
  });
});
