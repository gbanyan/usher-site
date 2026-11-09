import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { absoluteUrl, getSiteUrl } from "./site";

beforeEach(() => {
  vi.stubEnv("SITE_URL", "https://www.usher.org.tw/");
});
afterEach(() => vi.unstubAllEnvs());

describe("getSiteUrl", () => {
  it("strips trailing slashes", () => {
    expect(getSiteUrl()).toBe("https://www.usher.org.tw");
  });
});

describe("absoluteUrl", () => {
  it.each([
    ["/images/a.jpg", "https://www.usher.org.tw/images/a.jpg"],
    ["images/a.jpg", "https://www.usher.org.tw/images/a.jpg"],
    ["/", "https://www.usher.org.tw/"],
    ["https://member.usher.org.tw/storage/a.jpg", "https://member.usher.org.tw/storage/a.jpg"],
    ["http://localhost:8001/storage/a.jpg", "http://localhost:8001/storage/a.jpg"],
    // Only an http(s) scheme counts as absolute, not a path that starts with "http".
    ["httpdocs/a.jpg", "https://www.usher.org.tw/httpdocs/a.jpg"],
  ])("%s -> %s", (input, expected) => {
    expect(absoluteUrl(input)).toBe(expected);
  });
});
