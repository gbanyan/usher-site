import { describe, expect, it } from "vitest";
import {
  GOVERNANCE_DOCUMENTS,
  documentUpdatedLabel,
  findGovernanceDocuments,
  getDocumentUpdatedAt,
  hashPreview,
  latestDocumentUpdateLabel,
} from "./public-documents";
import type { PublicDocumentSummary } from "./types";

function makeDocument(title: string, slug: string): PublicDocumentSummary {
  return {
    id: 1,
    slug,
    public_uuid: slug,
    title,
    document_number: null,
    summary: null,
    description: null,
    status: "active",
    status_label: "啟用",
    access_level: "public",
    access_level_label: "公開",
    published_at: null,
    updated_at: null,
    expires_at: null,
    version_count: 1,
    category: null,
    current_version: null,
    links: {
      api_url: "",
      detail_url: "",
      web_url: "",
      download_url: null,
    },
    metadata: {
      document_type: null,
      expiration_status: null,
      auto_archive_on_expiry: false,
      expiry_notice: null,
    },
  };
}

describe("findGovernanceDocuments", () => {
  it("matches documents by the canonical governance titles", () => {
    const documents = [
      makeDocument("內政部立案函", "letter-2024"),
      makeDocument("法人登記證書", "registration-2024"),
    ];

    const { byKey, missing } = findGovernanceDocuments(documents);

    expect(Object.keys(byKey).sort()).toEqual(["letter", "registration"]);
    expect(byKey.letter?.slug).toBe("letter-2024");
    expect(byKey.registration?.slug).toBe("registration-2024");
    expect(byKey.charter).toBeUndefined();
    expect(missing.map((row) => row.key).sort()).toEqual(["charter", "license"]);
  });

  it("covers every GOVERNANCE_DOCUMENTS key when all documents exist", () => {
    const { byKey, missing } = findGovernanceDocuments(
      GOVERNANCE_DOCUMENTS.map((row) => makeDocument(row.title, row.key))
    );
    expect(Object.keys(byKey).sort()).toEqual(
      GOVERNANCE_DOCUMENTS.map((row) => row.key).sort()
    );
    expect(missing).toEqual([]);
  });

  it("finds every governance document in the committed snapshot", async () => {
    const { readFile } = await import("node:fs/promises");
    const list = JSON.parse(await readFile("content-snapshots/public-documents/list.json", "utf8"));
    expect(findGovernanceDocuments(list.data).missing).toEqual([]);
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

describe("display labels", () => {
  const doc = (uploaded_at: string | null) =>
    ({ published_at: null, updated_at: null, current_version: uploaded_at ? { uploaded_at } : null }) as never;

  it("formats the update date or returns null", () => {
    expect(documentUpdatedLabel(doc("2025-03-04T10:00:00+08:00"))).toMatch(/2025/);
    expect(documentUpdatedLabel(doc(null))).toBeNull();
    expect(documentUpdatedLabel(null)).toBeNull();
  });

  it("picks the newest update across documents", () => {
    expect(latestDocumentUpdateLabel([doc("2024-01-01T00:00:00Z"), doc("2025-06-01T00:00:00Z"), doc(null)])).toBe(
      documentUpdatedLabel(doc("2025-06-01T00:00:00Z"))
    );
    expect(latestDocumentUpdateLabel([doc(null)])).toBeNull();
  });

  it("previews the first 16 hash characters", () => {
    expect(hashPreview("0123456789abcdef0123")).toBe("0123456789abcdef...");
    expect(hashPreview(null)).toBeNull();
  });
});
