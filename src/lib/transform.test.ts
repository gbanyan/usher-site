import { describe, expect, it } from "vitest";
import type { ArticleSummary } from "./types";
import {
  normalizeArticleSummary,
  normalizeFeaturedImageUrl,
} from "./transform";

function makeSummary(overrides: Partial<ArticleSummary> = {}): ArticleSummary {
  return {
    id: 1,
    title: "測試文章",
    slug: "test-article",
    summary: null,
    excerpt: "摘要",
    content_type: "document",
    content_type_label: "協會文件",
    featured_image_url: null,
    featured_image_alt: null,
    author_name: null,
    is_pinned: false,
    published_at: "2026-08-01T12:00:00+08:00",
    categories: [],
    tags: [],
    ...overrides,
  };
}

describe("normalizeFeaturedImageUrl", () => {
  it("maps leading-slash migrated paths under /images", () => {
    expect(normalizeFeaturedImageUrl("/migrated-images/blog/pic.jpg")).toBe(
      "/images/blog/pic.jpg"
    );
  });

  it("maps bare migrated paths under /images", () => {
    expect(normalizeFeaturedImageUrl("migrated-images/blog/pic.jpg")).toBe(
      "/images/blog/pic.jpg"
    );
  });

  it("leaves other URLs and null untouched", () => {
    expect(
      normalizeFeaturedImageUrl("https://member.usher.org.tw/storage/a.jpg")
    ).toBe("https://member.usher.org.tw/storage/a.jpg");
    expect(normalizeFeaturedImageUrl(null)).toBeNull();
  });
});

describe("normalizeArticleSummary", () => {
  it("normalizes the featured image and keeps the rest", () => {
    const result = normalizeArticleSummary(
      makeSummary({ featured_image_url: "/migrated-images/a.jpg" })
    );
    expect(result.featured_image_url).toBe("/images/a.jpg");
    expect(result.slug).toBe("test-article");
  });
});
