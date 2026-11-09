#!/usr/bin/env node
/**
 * Post-build coverage check over dist/ (the build uses live CMS data, so this
 * does not compare against content-snapshots). Exits 1 with a list on failure:
 *   a) every <loc> in dist/sitemap.xml has a matching dist file (skipped while
 *      the sitemap does not exist yet);
 *   b) every internal href the templates emit (pages, nav, search shortcuts,
 *      404 suggestions, assets) resolves to a dist file or a _redirects rule.
 *      Broken links in CMS-derived regions (elements marked data-cms-content:
 *      rendered Markdown, attachment lists, CMS child-page lists) are printed
 *      as warnings for editors: a content mistake must not block publishing
 *      everything else;
 *   c) each article section (including public documents) has at least one
 *      detail page;
 *   d) /about links to at least one /document/<slug> page.
 */
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { ARTICLE_SECTION_CONFIG } from "../src/lib/article-sections.ts";

const DIST = path.join(process.cwd(), "dist");
// Every article section plus public documents.
const SECTIONS = [...Object.values(ARTICLE_SECTION_CONFIG).map((section) => section.path.slice(1)), "document"];
// Root-relative hrefs (not protocol-relative //host), without query or hash.
const INTERNAL_HREF = /href="(\/(?!\/)[^"#?]*)/g;

async function exists(p) {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else out.push(full);
  }
  return out;
}

function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function routeToFile(route) {
  const clean = route.replace(/\/+$/, "") || "/";
  return clean === "/" ? path.join(DIST, "index.html") : path.join(DIST, `${clean}.html`);
}

async function resolves(route) {
  const decoded = safeDecode(route);
  return (
    (await exists(routeToFile(decoded))) ||
    (await exists(path.join(DIST, decoded, "index.html"))) ||
    (await existsAsFile(path.join(DIST, decoded)))
  );
}

async function existsAsFile(p) {
  try {
    return (await stat(p)).isFile();
  } catch {
    return false;
  }
}

const VOID_ELEMENTS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);

/**
 * Split a page into template HTML and the CMS-derived regions inside it: each
 * element carrying data-cms-content, up to its matching closing tag.
 */
function splitCmsContent(html) {
  const cms = [];
  let template = "";
  let cursor = 0;
  for (;;) {
    const marker = html.indexOf("data-cms-content", cursor);
    if (marker === -1) break;
    const start = html.lastIndexOf("<", marker);
    const name = /^<([a-zA-Z][a-zA-Z0-9-]*)/.exec(html.slice(start))?.[1] ?? "div";
    const openEnd = html.indexOf(">", marker);
    let end = html.length;
    if (openEnd !== -1 && (VOID_ELEMENTS.has(name.toLowerCase()) || html[openEnd - 1] === "/")) {
      end = openEnd + 1; // void or self-closing: the region is the tag itself
    } else {
      const tag = new RegExp(`<\\/?${name}\\b`, "gi");
      tag.lastIndex = start;
      let depth = 0;
      for (let m; (m = tag.exec(html)); ) {
        depth += m[0][1] === "/" ? -1 : 1;
        if (depth === 0) {
          const close = html.indexOf(">", m.index);
          end = close === -1 ? html.length : close + 1;
          break;
        }
      }
    }
    template += html.slice(cursor, start);
    cms.push(html.slice(start, end));
    cursor = end;
  }
  return { template: template + html.slice(cursor), cms };
}

async function redirectSources() {
  const rules = await readFile(path.join(DIST, "_redirects"), "utf8").catch(() => "");
  return new Set(
    rules
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#"))
      .map((line) => line.split(/\s+/)[0])
  );
}

async function main() {
  if (!(await exists(DIST))) {
    console.error(`No build output at ${DIST}.`);
    process.exit(1);
  }
  const failures = [];

  // (a) sitemap
  const sitemap = path.join(DIST, "sitemap.xml");
  if (await exists(sitemap)) {
    const xml = await readFile(sitemap, "utf8");
    for (const [, loc] of xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)) {
      let route;
      try {
        route = new URL(loc).pathname;
      } catch {
        failures.push(`sitemap: invalid <loc> ${loc}`);
        continue;
      }
      if (!(await resolves(route))) failures.push(`sitemap: ${loc} has no dist file`);
    }
  } else {
    console.log("check-build-coverage: dist/sitemap.xml absent, skipping sitemap check.");
  }

  // (b) internal hrefs
  const redirects = await redirectSources();
  const htmlFiles = (await walk(DIST)).filter(
    (f) => f.endsWith(".html") && !f.includes(`${path.sep}_pagefind${path.sep}`)
  );
  const missing = new Map();
  const missingInContent = new Map();
  const record = (map, href, file) => {
    const pages = map.get(href) ?? new Set();
    pages.add(path.relative(DIST, file));
    map.set(href, pages);
  };
  for (const file of htmlFiles) {
    const { template, cms } = splitCmsContent(await readFile(file, "utf8"));
    for (const [, href] of template.matchAll(INTERNAL_HREF)) {
      if (!redirects.has(href) && !(await resolves(href))) record(missing, href, file);
    }
    for (const [, href] of cms.join("\n").matchAll(INTERNAL_HREF)) {
      if (!redirects.has(href) && !(await resolves(href))) record(missingInContent, href, file);
    }
  }
  for (const [href, pages] of missing) {
    failures.push(`broken link ${href} (from ${[...pages].slice(0, 3).join(", ")})`);
  }
  for (const [href, pages] of missingInContent) {
    console.warn(
      `check-build-coverage: WARNING broken link in CMS content ${safeDecode(href)} (from ${[...pages].slice(0, 3).join(", ")}); fix it in the CMS.`
    );
  }

  // (c) each section has detail pages
  for (const section of SECTIONS) {
    const dir = path.join(DIST, section);
    const count = (await exists(dir))
      ? (await readdir(dir)).filter((f) => f.endsWith(".html")).length
      : 0;
    if (count === 0) failures.push(`no detail pages generated for /${section}/`);
    else console.log(`check-build-coverage: /${section}/ ${count} detail pages`);
  }

  // (d) /about links to governance documents
  const aboutFile = path.join(DIST, "about.html");
  if (!(await exists(aboutFile))) {
    failures.push("dist/about.html is missing");
  } else {
    const about = await readFile(aboutFile, "utf8");
    const links = [...about.matchAll(/href="(\/document\/[^"#?]+)/g)].map((m) => m[1]);
    if (links.length === 0) failures.push("/about links to no /document/ pages");
    else console.log(`check-build-coverage: /about links to ${links.length} document pages`);
  }

  if (failures.length > 0) {
    console.error("check-build-coverage FAILED:");
    for (const f of failures) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log("check-build-coverage: OK");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
