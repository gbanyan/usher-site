import { describe, expect, it } from "vitest";
import type { ArticleSummary } from "./types";
import {
  extractContactContent,
  getDocumentUpdatedAt,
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

describe("extractContactContent", () => {
  it.each([
    "## 捐款管道\n\n（待建立金流）",
    "## 捐款管道\n\n(待建立金流）",
    "## 捐款管道\n\n（待建立金流)",
    "## 捐款管道\n\n(待建立金流)",
  ])("detects the donation placeholder and drops the section (%#)", (content) => {
    const result = extractContactContent(content);
    expect(result.donationPending).toBe(true);
    expect(result.content).not.toContain("待建立金流");
    expect(result.content).not.toContain("捐款管道");
  });

  it("passes real content through untouched", () => {
    const content = "## 捐款管道\n\n請匯款至本會帳戶。";
    const result = extractContactContent(content);
    expect(result.donationPending).toBe(false);
    expect(result.content).toBe(content);
  });
});

describe("getDocumentUpdatedAt", () => {
  const doc = (overrides: Record<string, unknown>) =>
    ({
      published_at: "2024-08-01T00:00:00+08:00",
      updated_at: "2026-10-22T10:00:00+08:00",
      current_version: { uploaded_at: "2026-02-11T09:15:49+08:00" },
      ...overrides,
    }) as Parameters<typeof getDocumentUpdatedAt>[0];

  it("uses the current version's upload date, not the record's updated_at", () => {
    expect(getDocumentUpdatedAt(doc({}))).toBe("2026-02-11T09:15:49+08:00");
  });

  it("falls back to published_at without a version upload date", () => {
    expect(getDocumentUpdatedAt(doc({ current_version: null }))).toBe(
      "2024-08-01T00:00:00+08:00"
    );
  });

  it("falls back to updated_at as a last resort", () => {
    expect(
      getDocumentUpdatedAt(doc({ current_version: null, published_at: null }))
    ).toBe("2026-10-22T10:00:00+08:00");
  });

  it("handles a missing document", () => {
    expect(getDocumentUpdatedAt(undefined)).toBeNull();
  });
});
