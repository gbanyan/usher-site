#!/usr/bin/env node
/**
 * Mirror the CMS content the site builds from into content-snapshots/
 * (raw CMS responses; list files are one merged page) and, unless
 * --skip-attachments, download article attachments into public/attachments/.
 *
 * File locations come from src/lib/snapshot-layout.ts and CMS access from
 * src/lib/cms-client.ts (retries, build token), the same modules the
 * snapshot content source and the HTTP content source use during the build.
 *
 * Usage: npm run snapshot [-- --api <url>] [-- --out <dir>] [-- --skip-attachments]
 */
import path from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import { createCmsClient, getCmsApiUrl } from "../src/lib/cms-client.ts";
import { fetchWithRetry } from "../src/lib/retry.ts";
import {
  CMS_PAGE_SLUGS,
  SNAPSHOT_ARTICLE_TYPES,
  SNAPSHOT_FILES,
  attachmentFile,
} from "../src/lib/snapshot-layout.ts";

function getArg(flag) {
  const idx = process.argv.indexOf(flag);
  if (idx === -1) return null;
  const val = process.argv[idx + 1];
  if (!val || val.startsWith("--")) return null;
  return val;
}

const apiBase =
  getArg("--api") || process.env.SNAPSHOT_API_URL || getCmsApiUrl(process.env);
const token = process.env.SITE_BUILD_TOKEN;
const cms = createCmsClient({ apiUrl: apiBase, token });

const snapshotDir =
  getArg("--out") ||
  process.env.CONTENT_SNAPSHOT_DIR ||
  path.join(process.cwd(), "content-snapshots");

const downloadAttachments = !process.argv.includes("--skip-attachments");

async function writeJson(rel, data) {
  const full = path.join(snapshotDir, rel);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, JSON.stringify(data, null, 2) + "\n", "utf8");
}

/** A whole paginated collection, stored as one page. */
function asSinglePage(data) {
  return {
    data,
    meta: {
      current_page: 1,
      last_page: 1,
      per_page: data.length || 100,
      total: data.length,
      from: data.length ? 1 : null,
      to: data.length || null,
    },
    links: { first: null, last: null, prev: null, next: null },
  };
}

async function downloadFile(url, destAbsPath) {
  const res = await fetchWithRetry(
    url,
    { headers: token ? { "X-Site-Build-Token": token } : {} },
    { timeoutMs: 60_000, describe: (r) => `Download failed: ${r.status} ${r.statusText} (${url})` }
  );
  const buf = Buffer.from(await res.arrayBuffer());
  await mkdir(path.dirname(destAbsPath), { recursive: true });
  await writeFile(destAbsPath, buf);
}

async function main() {
  console.log(`API: ${apiBase}`);
  console.log(`Snapshots: ${snapshotDir}`);
  console.log(`Attachments: ${downloadAttachments ? "download" : "skip"}`);

  await writeJson(SNAPSHOT_FILES.homepage, await cms.get("/homepage"));
  await writeJson(SNAPSHOT_FILES.organizationProfile, await cms.get("/organization-profile"));

  for (const slug of CMS_PAGE_SLUGS) {
    await writeJson(SNAPSHOT_FILES.page(slug), await cms.get(`/pages/${slug}`));
  }

  const documents = await cms.getAll("/public-documents");
  await writeJson(SNAPSHOT_FILES.publicDocumentList, asSinglePage(documents));
  for (const { slug } of documents) {
    await writeJson(SNAPSHOT_FILES.publicDocument(slug), await cms.get(`/public-documents/${slug}`));
  }

  for (const type of SNAPSHOT_ARTICLE_TYPES) {
    const articles = await cms.getAll(`/articles?type=${type}`);
    await writeJson(SNAPSHOT_FILES.articleList(type), asSinglePage(articles));

    for (const { slug } of articles) {
      const detail = await cms.get(`/articles/${slug}`);
      await writeJson(SNAPSHOT_FILES.article(slug), detail);

      if (!downloadAttachments) continue;
      for (const att of detail?.data?.attachments ?? []) {
        await downloadFile(
          `${apiBase}/articles/${slug}/attachments/${att.id}/download`,
          path.join(process.cwd(), "public", attachmentFile(slug, att.id, att.original_filename))
        );
      }
    }
  }

  console.log("Snapshot complete.");
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
