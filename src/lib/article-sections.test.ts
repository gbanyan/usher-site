import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ARTICLE_LISTINGS,
  articlesInListing,
  articlesInSection,
  canonicalPath,
  hasCuratedConflict,
  listingOf,
  relatedArticles,
  sectionOf,
} from "./article-sections";
import { buildSitemapEntries } from "./sitemap";
import type { ArticleSummary, ContentType } from "./types";

function article(
  slug: string,
  content_type: ContentType,
  categories: string[] = [],
  published_at: string | null = "2024-05-01T00:00:00Z"
) {
  return {
    slug,
    content_type,
    published_at,
    categories: categories.map((c) => ({ id: 1, name: c, slug: c, description: null })),
  } as unknown as ArticleSummary;
}

describe("sectionOf and canonicalPath", () => {
  it.each([
    ["notice", [], "notice", "/notice/x"],
    ["notice", ["story"], "notice", "/notice/x"],
    ["related_news", [], "related_news", "/related-news/x"],
    ["blog", [], "blog", "/blog/x"],
    ["blog", ["category-306"], "blog", "/blog/x"],
    ["blog", ["story"], "story", "/story/x"],
    ["blog", ["guides"], "guides", "/guides/x"],
    ["blog", ["story", "guides"], "guides", "/guides/x"],
    ["blog", ["guides", "story"], "guides", "/guides/x"],
  ] as const)("%s with %j belongs to %s at %s", (type, categories, section, url) => {
    const a = article("x", type, [...categories]);
    expect(sectionOf(a)).toBe(section);
    expect(canonicalPath(a)).toBe(url);
  });

  it("treats a blog article without categories as blog", () => {
    expect(sectionOf({ content_type: "blog" })).toBe("blog");
  });

  it("refuses public documents, which are not articles", () => {
    expect(() => sectionOf({ content_type: "document" })).toThrow();
  });
});

describe("hasCuratedConflict", () => {
  it("flags blog articles carrying both curated categories", () => {
    expect(hasCuratedConflict(article("x", "blog", ["story", "guides"]))).toBe(true);
    expect(hasCuratedConflict(article("x", "blog", ["story"]))).toBe(false);
    expect(hasCuratedConflict(article("x", "notice", ["story", "guides"]))).toBe(false);
  });
});

describe("articlesInSection", () => {
  const all = [
    article("plain", "blog"),
    article("s", "blog", ["story"]),
    article("both", "blog", ["story", "guides"]),
    article("n", "notice"),
  ];

  it("keeps only articles whose canonical section matches", () => {
    expect(articlesInSection("story", all).map((a) => a.slug)).toEqual(["s"]);
    expect(articlesInSection("guides", all).map((a) => a.slug)).toEqual(["both"]);
    expect(articlesInSection("blog", all).map((a) => a.slug)).toEqual(["plain"]);
    expect(articlesInSection("notice", all).map((a) => a.slug)).toEqual(["n"]);
  });
});

describe("articlesInListing", () => {
  const all = [
    article("old-blog", "blog", [], "2023-01-01T00:00:00Z"),
    article("story", "blog", ["story"], "2025-01-01T00:00:00Z"),
    article("new-notice", "notice", [], "2024-06-01T00:00:00Z"),
    article("undated", "blog", [], null),
    article("press", "related_news", [], "2025-02-01T00:00:00Z"),
  ];

  it("活動與公告 holds notices and uncurated blog articles, newest first", () => {
    expect(articlesInListing("news", all).map((a) => a.slug)).toEqual([
      "new-notice",
      "old-blog",
      "undated",
    ]);
  });

  it("other listings hold exactly their own section", () => {
    expect(articlesInListing("story", all).map((a) => a.slug)).toEqual(["story"]);
    expect(articlesInListing("related_news", all).map((a) => a.slug)).toEqual(["press"]);
    expect(articlesInListing("guides", all)).toEqual([]);
  });

  it("single-section listings keep the CMS order, so pinned articles stay on top", () => {
    const stories = [
      article("pinned-old", "blog", ["story"], "2020-01-01T00:00:00Z"),
      article("new", "blog", ["story"], "2025-01-01T00:00:00Z"),
    ];
    expect(articlesInListing("story", stories).map((a) => a.slug)).toEqual(["pinned-old", "new"]);
  });
});

describe("listingOf", () => {
  it("sends blog and notice back to 活動與公告", () => {
    expect(listingOf("blog")).toBe(ARTICLE_LISTINGS.news);
    expect(listingOf("notice")).toBe(ARTICLE_LISTINGS.news);
    expect(ARTICLE_LISTINGS.news.path).toBe("/news");
  });

  it("keeps other sections on their own listing", () => {
    expect(listingOf("story").path).toBe("/story");
    expect(listingOf("guides").path).toBe("/guides");
    expect(listingOf("related_news").path).toBe("/related-news");
  });
});

describe("relatedArticles", () => {
  const related = [
    article("plain", "blog"),
    article("s", "blog", ["story"]),
    article("both", "blog", ["story", "guides"]),
  ];

  it("curated sections keep only related articles from the same section", () => {
    expect(relatedArticles("story", related).map((a) => a.slug)).toEqual(["s"]);
    expect(relatedArticles("guides", related).map((a) => a.slug)).toEqual(["both"]);
  });

  it("other sections keep the CMS related set", () => {
    expect(relatedArticles("blog", related)).toEqual(related);
  });
});

describe("snapshot invariant", () => {
  const read = (type: string): ArticleSummary[] =>
    JSON.parse(
      readFileSync(path.join(process.cwd(), "content-snapshots", "articles", `list-${type}.json`), "utf8")
    ).data;
  const articles = [...read("blog"), ...read("notice"), ...read("related_news")];
  const site = "https://example.test";

  it("gives every article exactly one canonical URL, each listed once in the sitemap", () => {
    const canonical = articles.map((a) => `${site}${canonicalPath(a)}`);
    expect(new Set(canonical).size).toBe(canonical.length);

    const sitemapArticleUrls = buildSitemapEntries({ articles, documents: [], siteUrl: site })
      .map((e) => e.url)
      .filter((url) => /\/(blog|notice|story|guides|related-news)\//.test(url));
    expect([...sitemapArticleUrls].sort()).toEqual([...canonical].sort());
  });

  it("places every article in exactly one listing", () => {
    const listed = Object.keys(ARTICLE_LISTINGS).flatMap((key) =>
      articlesInListing(key as keyof typeof ARTICLE_LISTINGS, articles).map((a) => a.slug)
    );
    expect([...listed].sort()).toEqual(articles.map((a) => a.slug).sort());
  });
});
