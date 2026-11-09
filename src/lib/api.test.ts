import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

async function loadApi() {
  vi.resetModules();
  return import("./api");
}

type Api = Awaited<ReturnType<typeof loadApi>>;

const blog = (slug: string, categories: string[], featured_image_url: string | null = null) => ({
  slug,
  content_type: "blog",
  featured_image_url,
  categories: categories.map((c) => ({ id: 1, name: c, slug: c, description: null })),
});

beforeEach(() => {
  vi.stubEnv("CONTENT_SOURCE", "api");
  vi.stubEnv("CMS_API_URL", "http://cms.test/api/v1");
  vi.stubEnv("NEXT_PUBLIC_API_URL", "");
  vi.stubEnv("SITE_BUILD_TOKEN", "");
  vi.stubEnv("CMS_FETCH_RETRY_DELAYS_MS", "0,0");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("api mode", () => {
  it("normalises migrated featured images in article lists and details", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.includes("/articles?")
          ? jsonResponse({ data: [blog("a", [], "/migrated-images/blog/a.jpg")], meta: { last_page: 1 } })
          : jsonResponse({
              data: blog("a", [], "migrated-images/blog/a.jpg"),
              related: [blog("b", [], "/migrated-images/b.jpg")],
            })
      )
    );
    const api = await loadApi();
    expect((await api.getAllArticles({ type: "blog" }))[0].featured_image_url).toBe("/images/blog/a.jpg");
    const detail = await api.getArticle("a");
    expect(detail.data.featured_image_url).toBe("/images/blog/a.jpg");
    expect(detail.related[0].featured_image_url).toBe("/images/b.jpg");
  });

  it("drops related items that are not articles (legacy document type) so cards never see them", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({
          data: blog("a", []),
          related: [blog("b", []), { ...blog("legacy-doc", []), content_type: "document" }],
        })
      )
    );
    const { getArticle } = await loadApi();
    expect((await getArticle("a")).related.map((r) => r.slug)).toEqual(["b"]);
  });

  it("returns the live story section for the English page", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({
          data: [blog("plain", []), blog("s", ["story"]), blog("both", ["story", "guides"])],
          meta: { last_page: 1 },
        })
      )
    );
    const { getChineseStoryFallbackArticles } = await loadApi();
    expect((await getChineseStoryFallbackArticles()).map((a) => a.slug)).toEqual(["s"]);
  });

  it.each([
    ["getAllArticles", (api: Api) => api.getAllArticles({ type: "blog" })],
    ["getAllPublicDocuments", (api: Api) => api.getAllPublicDocuments()],
    ["getPublicDocument", (api: Api) => api.getPublicDocument("s")],
    ["getOrganizationProfile", (api: Api) => api.getOrganizationProfile()],
    ["getChineseStoryFallbackArticles", (api: Api) => api.getChineseStoryFallbackArticles()],
  ])("%s fails the build on a CMS error, including 404", async (_name, call) => {
    for (const status of [503, 404]) {
      vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({}, status)));
      const api = await loadApi();
      await expect(call(api)).rejects.toThrow(String(status));
    }
  });

  it("links attachments to the CMS download endpoint", async () => {
    const { getAttachmentDownloadUrl } = await loadApi();
    expect(getAttachmentDownloadUrl("a", 3, "x.pdf")).toBe(
      "http://cms.test/api/v1/articles/a/attachments/3/download"
    );
  });
});

describe("snapshot mode", () => {
  beforeEach(() => {
    vi.stubEnv("CONTENT_SOURCE", "snapshot");
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({}, 500)));
  });

  it("serves every page's data from the committed snapshot without the network", async () => {
    const api = await loadApi();
    const [articles, homepage, documents, profile, page] = await Promise.all([
      api.getAllArticles({ type: "blog" }),
      api.getHomepage(),
      api.getAllPublicDocuments(),
      api.getOrganizationProfile(),
      api.getPage("logo_represent"),
    ]);
    expect(articles.length).toBeGreaterThan(0);
    expect((await api.getArticle(articles[0].slug)).data.slug).toBe(articles[0].slug);
    expect(homepage.latest_related_news.length).toBeGreaterThan(0);
    expect(documents.length).toBeGreaterThan(0);
    expect(profile.name).toBe("台灣尤塞氏症暨視聽弱協會");
    expect(page.slug).toBe("logo_represent");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("links attachments to the downloaded snapshot copy", async () => {
    const { getAttachmentDownloadUrl } = await loadApi();
    expect(getAttachmentDownloadUrl("a", 3, "x y.pdf")).toBe("/attachments/a/3-x_y.pdf");
  });
});
