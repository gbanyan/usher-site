import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, createCmsClient, getCmsApiUrl } from "./cms-client";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const API = "http://cms.test/api/v1";

/** The client's get(), as the tests call it. */
function client(token?: string) {
  const c = createCmsClient({ apiUrl: API, token });
  return <T = unknown>(endpoint: string) => c.get<T>(endpoint);
}

beforeEach(() => {
  vi.stubEnv("CMS_FETCH_RETRY_DELAYS_MS", "0,0");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("getCmsApiUrl", () => {
  it("reads CMS_API_URL, falling back to NEXT_PUBLIC_API_URL, then localhost:8001", () => {
    expect(getCmsApiUrl({ CMS_API_URL: "http://a/api/v1", NEXT_PUBLIC_API_URL: "http://b" })).toBe("http://a/api/v1");
    expect(getCmsApiUrl({ CMS_API_URL: "", NEXT_PUBLIC_API_URL: "http://b/api/v1" })).toBe("http://b/api/v1");
    expect(getCmsApiUrl({})).toBe("http://localhost:8001/api/v1");
  });
});

describe("createCmsClient().get", () => {
  it("sends the build token header when SITE_BUILD_TOKEN is set", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    const fetchAPI = client("t");
    await fetchAPI("/x");
    const init = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect((init.headers as Record<string, string>)["X-Site-Build-Token"]).toBe("t");
  });

  it("does not send the header when SITE_BUILD_TOKEN is empty", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    const fetchAPI = client();
    await fetchAPI("/x");
    const init = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect(init.headers as Record<string, string>).not.toHaveProperty(
      "X-Site-Build-Token"
    );
  });

  it("throws on non-2xx with the status code", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({}, 429)));
    const fetchAPI = client();
    await expect(fetchAPI("/x")).rejects.toThrow(/429/);
  });

  it("memoizes identical requests within a build", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ a: 1 }));
    vi.stubGlobal("fetch", fetchMock);
    const fetchAPI = client();
    const [a, b] = await Promise.all([fetchAPI("/x"), fetchAPI("/x")]);
    expect(a).toEqual(b);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("createCmsClient().get retries", () => {
  it("retries network errors and resolves, leaving one cache entry", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockResolvedValueOnce(jsonResponse({ ok: 1 }));
    vi.stubGlobal("fetch", fetchMock);
    const fetchAPI = client();
    await expect(fetchAPI("/x")).resolves.toEqual({ ok: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    await fetchAPI("/x");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("gives up after 3 attempts on persistent 503 with status in message", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({}, 503));
    vi.stubGlobal("fetch", fetchMock);
    const fetchAPI = client();
    const err = (await fetchAPI("/x").catch((e: unknown) => e)) as InstanceType<
      typeof ApiError
    >;
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(503);
    expect(err.message).toMatch(/503/);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("rethrows the last network error after 3 attempts", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    vi.stubGlobal("fetch", fetchMock);
    const fetchAPI = client();
    await expect(fetchAPI("/x")).rejects.toThrow(/fetch failed/);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("does not retry 404", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({}, 404));
    vi.stubGlobal("fetch", fetchMock);
    const fetchAPI = client();
    await expect(fetchAPI("/x")).rejects.toThrow(/404/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not retry 401", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({}, 401));
    vi.stubGlobal("fetch", fetchMock);
    const fetchAPI = client();
    await expect(fetchAPI("/x")).rejects.toThrow(/401/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("retries 429 then succeeds", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({}, 429))
      .mockResolvedValueOnce(jsonResponse({ ok: 2 }));
    vi.stubGlobal("fetch", fetchMock);
    const fetchAPI = client();
    await expect(fetchAPI("/x")).resolves.toEqual({ ok: 2 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("cancels the unconsumed body of a failed response before retrying", async () => {
    const cancel = vi.fn(async () => {});
    const failing = { ok: false, status: 503, statusText: "x", headers: new Headers(), body: { cancel } } as unknown as Response;
    const fetchMock = vi.fn().mockResolvedValueOnce(failing).mockResolvedValueOnce(jsonResponse({ ok: 3 }));
    vi.stubGlobal("fetch", fetchMock);
    const fetchAPI = client();
    await expect(fetchAPI("/x")).resolves.toEqual({ ok: 3 });
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it("honours Retry-After seconds on 429, capped at 10 s", async () => {
    const delays: number[] = [];
    vi.stubGlobal("setTimeout", ((fn: () => void, ms?: number) => {
      delays.push(ms ?? 0);
      fn();
      return 0;
    }) as unknown as typeof setTimeout);
    const rl = (v: string) => new Response("{}", { status: 429, headers: { "retry-after": v } });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(rl("2"))
      .mockResolvedValueOnce(rl("120"))
      .mockResolvedValueOnce(jsonResponse({ ok: 4 }));
    vi.stubGlobal("fetch", fetchMock);
    const fetchAPI = client();
    await expect(fetchAPI("/x")).resolves.toEqual({ ok: 4 });
    expect(delays).toEqual([2000, 10000]);
  });

  it("passes an abort signal to each attempt", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({}));
    vi.stubGlobal("fetch", fetchMock);
    const fetchAPI = client();
    await fetchAPI("/x");
    const init = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });
});


describe("createCmsClient().getAll", () => {
  it("follows meta.last_page and concatenates pages in order", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      const page = Number(new URL(url).searchParams.get("page"));
      return jsonResponse({ data: [`p${page}`], meta: { per_page: 1, last_page: 3, total: 3 } });
    });
    vi.stubGlobal("fetch", fetchMock);
    const items = await createCmsClient({ apiUrl: API }).getAll<string>("/articles?type=blog");
    expect(items).toEqual(["p1", "p2", "p3"]);
    expect(String(fetchMock.mock.calls[0][0])).toBe(`${API}/articles?type=blog&page=1&per_page=100`);
  });

  it("uses ? for endpoints without a query string", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ data: [], meta: { last_page: 1 } }));
    vi.stubGlobal("fetch", fetchMock);
    await createCmsClient({ apiUrl: API }).getAll("/public-documents");
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toBe(`${API}/public-documents?page=1&per_page=100`);
  });

  it("fails as a whole when a later page fails", async () => {
    const fetchMock = vi.fn(async (url: string) =>
      new URL(url).searchParams.get("page") === "1"
        ? jsonResponse({ data: [1], meta: { last_page: 2 } })
        : jsonResponse({}, 404)
    );
    vi.stubGlobal("fetch", fetchMock);
    await expect(createCmsClient({ apiUrl: API }).getAll("/x")).rejects.toBeInstanceOf(ApiError);
  });
});
