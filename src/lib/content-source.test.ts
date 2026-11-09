import { readFile } from "node:fs/promises";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createCmsClient } from "./cms-client";
import {
  contentSourceFromEnv,
  createHttpSource,
  createSnapshotSource,
  type ContentSource,
} from "./content-source";
import { CMS_PAGE_SLUGS, SNAPSHOT_ARTICLE_TYPES, SNAPSHOT_FILES } from "./snapshot-layout";

const SNAPSHOT_DIR = path.join(process.cwd(), "content-snapshots");
const API = "http://cms.test/api/v1";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

/**
 * A fake CMS that serves the committed snapshot over HTTP, so the HTTP
 * adapter and the snapshot adapter can be checked against the same content.
 */
function fakeCms(dir: string) {
  const file = (relative: string) =>
    readFile(path.join(dir, relative), "utf8").then(
      (raw) => json(JSON.parse(raw)),
      () => json({ message: "Not Found" }, 404)
    );

  return vi.fn(async (input: string) => {
    const url = new URL(input);
    const route = url.pathname.replace(/^\/api\/v1/, "");
    let m: RegExpMatchArray | null;
    if (route === "/articles") return file(SNAPSHOT_FILES.articleList(url.searchParams.get("type") as never));
    if ((m = route.match(/^\/articles\/([^/]+)$/))) return file(SNAPSHOT_FILES.article(m[1]));
    if ((m = route.match(/^\/pages\/([^/]+)$/))) return file(SNAPSHOT_FILES.page(m[1] as never));
    if (route === "/homepage") return file(SNAPSHOT_FILES.homepage);
    if (route === "/organization-profile") return file(SNAPSHOT_FILES.organizationProfile);
    if (route === "/public-documents") return file(SNAPSHOT_FILES.publicDocumentList);
    if ((m = route.match(/^\/public-documents\/([^/]+)$/))) return file(SNAPSHOT_FILES.publicDocument(m[1]));
    return json({ message: "Not Found" }, 404);
  });
}

beforeEach(() => {
  vi.stubEnv("CMS_FETCH_RETRY_DELAYS_MS", "0,0");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("HTTP and snapshot adapters agree on the same content", () => {
  let http: ContentSource;
  const snapshot = createSnapshotSource(SNAPSHOT_DIR);

  beforeEach(() => {
    vi.stubGlobal("fetch", fakeCms(SNAPSHOT_DIR));
    http = createHttpSource(createCmsClient({ apiUrl: API }));
  });

  it.each(SNAPSHOT_ARTICLE_TYPES)("listArticles(%s) and every article detail", async (type) => {
    const list = await snapshot.listArticles(type);
    expect(list.length).toBeGreaterThan(0);
    expect(await http.listArticles(type)).toEqual(list);
    for (const { slug } of list) {
      expect(await http.getArticle(slug)).toEqual(await snapshot.getArticle(slug));
    }
  });

  it.each(CMS_PAGE_SLUGS)("getPage(%s) unwraps the page", async (slug) => {
    const page = await snapshot.getPage(slug);
    expect(page.slug).toBeTruthy();
    expect(await http.getPage(slug)).toEqual(page);
  });

  it("homepage and organisation profile", async () => {
    expect(await http.getHomepage()).toEqual(await snapshot.getHomepage());
    const profile = await snapshot.getOrganizationProfile();
    expect(profile.name).toBeTruthy();
    expect(await http.getOrganizationProfile()).toEqual(profile);
  });

  it("public documents and every document detail", async () => {
    const list = await snapshot.listPublicDocuments();
    expect(list.length).toBeGreaterThan(0);
    expect(await http.listPublicDocuments()).toEqual(list);
    for (const { slug } of list) {
      expect(await http.getPublicDocument(slug)).toEqual(await snapshot.getPublicDocument(slug));
    }
  });

  it("both reject a missing resource instead of returning something empty", async () => {
    await expect(http.getArticle("no-such-article")).rejects.toThrow(/404/);
    await expect(snapshot.getArticle("no-such-article")).rejects.toThrow();
    await expect(http.getPublicDocument("no-such-doc")).rejects.toThrow(/404/);
    await expect(snapshot.getPublicDocument("no-such-doc")).rejects.toThrow();
  });
});

describe("attachment URLs", () => {
  it("HTTP links to the CMS download endpoint", () => {
    const http = createHttpSource(createCmsClient({ apiUrl: API }));
    expect(http.attachmentUrl("a-slug", 7, "報告 v2.pdf")).toBe(`${API}/articles/a-slug/attachments/7/download`);
  });

  it("snapshot links to the file the snapshot writer downloaded", () => {
    const snapshot = createSnapshotSource(SNAPSHOT_DIR);
    expect(snapshot.attachmentUrl("a-slug", 7, "報告 v2.pdf")).toBe("/attachments/a-slug/7-_v2.pdf");
    expect(snapshot.attachmentUrl("a-slug", 7)).toBe("/attachments/a-slug/7-attachment");
  });
});

describe("contentSourceFromEnv", () => {
  it("reads the committed snapshot in snapshot mode without touching the network", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const source = contentSourceFromEnv({ CONTENT_SOURCE: "snapshot" });
    expect((await source.getHomepage()).latest_blog.length).toBeGreaterThan(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("talks to CMS_API_URL with the build token in api mode (the default)", async () => {
    const fetchMock = vi.fn(async () => json({ data: { name: "x" } }));
    vi.stubGlobal("fetch", fetchMock);
    await contentSourceFromEnv({ CMS_API_URL: API, SITE_BUILD_TOKEN: "t" }).getOrganizationProfile();
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${API}/organization-profile`);
    expect((init.headers as Record<string, string>)["X-Site-Build-Token"]).toBe("t");
  });

  it("rejects an unknown CONTENT_SOURCE", () => {
    expect(() => contentSourceFromEnv({ CONTENT_SOURCE: "snapshots" })).toThrow(/Unknown CONTENT_SOURCE/);
  });
});
