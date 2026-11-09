import { HttpStatusError, fetchWithRetry } from "./retry.ts";

/**
 * Raw access to the Laravel CMS JSON API: base URL, build token header,
 * transient-only retries, per-client request memoisation and "fetch every
 * page" for paginated endpoints. Used by the HTTP content source during the
 * build and by scripts/snapshot-content.mjs, so both talk to the CMS the same
 * way. Imports carry .ts extensions so Node can load this file from scripts.
 */

export class ApiError extends HttpStatusError {
  constructor(status: number, message: string, retryAfterMs?: number) {
    super(status, message, retryAfterMs);
    this.name = "ApiError";
  }
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

/** CMS API base from the environment (NEXT_PUBLIC_API_URL kept for rollback). */
export function getCmsApiUrl(env: Record<string, string | undefined> = process.env): string {
  return env.CMS_API_URL || env.NEXT_PUBLIC_API_URL || "http://localhost:8001/api/v1";
}

export const CMS_PAGE_SIZE = 100;
const FETCH_TIMEOUT_MS = 20_000;

interface PaginatedPage<T> {
  data: T[];
  meta?: { per_page?: number; last_page?: number; total?: number };
}

export interface CmsClient {
  readonly apiUrl: string;
  /** GET an endpoint (path relative to the API base, e.g. "/homepage"). */
  get<T>(endpoint: string): Promise<T>;
  /** GET every page of a paginated endpoint and return all items in order. */
  getAll<T>(endpoint: string): Promise<T[]>;
}

export function createCmsClient(options: { apiUrl: string; token?: string }): CmsClient {
  const { apiUrl, token } = options;
  const cache = new Map<string, Promise<unknown>>();

  function get<T>(endpoint: string): Promise<T> {
    const url = `${apiUrl}${endpoint}`;
    const cached = cache.get(url);
    if (cached) return cached as Promise<T>;

    const headers: Record<string, string> = { Accept: "application/json" };
    if (token) headers["X-Site-Build-Token"] = token;

    const request = fetchWithRetry<T>(
      url,
      { headers },
      {
        timeoutMs: FETCH_TIMEOUT_MS,
        describe: (res) => `API error: ${res.status} ${res.statusText} (${url})`,
        makeError: (status, message, retryAfterMs) => new ApiError(status, message, retryAfterMs),
        read: (res) => res.json(),
      }
    );
    cache.set(url, request);
    // Do not cache failures: a retry in the same process may succeed.
    request.catch(() => cache.delete(url));
    return request;
  }

  async function getAll<T>(endpoint: string): Promise<T[]> {
    const separator = endpoint.includes("?") ? "&" : "?";
    const pageUrl = (page: number) => `${endpoint}${separator}page=${page}&per_page=${CMS_PAGE_SIZE}`;

    const first = await get<PaginatedPage<T>>(pageUrl(1));
    const items = [...first.data];
    const pageSize = Math.max(1, first.meta?.per_page ?? CMS_PAGE_SIZE);
    const totalPages = Math.max(1, first.meta?.last_page ?? Math.ceil((first.meta?.total ?? items.length) / pageSize));
    for (let page = 2; page <= totalPages; page += 1) {
      items.push(...(await get<PaginatedPage<T>>(pageUrl(page))).data);
    }
    return items;
  }

  return { apiUrl, get, getAll };
}
