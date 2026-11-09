# Content Snapshots

Build-time copies of the Laravel CMS API responses. `CONTENT_SOURCE=snapshot`
builds read these files instead of the live CMS (CI uses this mode).

Which file holds which resource is defined once in `src/lib/snapshot-layout.ts`,
shared by the writer (`scripts/snapshot-content.mjs`) and the reader
(`src/lib/content-source.ts`). Files hold raw CMS responses; list files are the
whole collection merged into one page. Pages are named by CMS slug
(`pages/logo_represent.json`).

Generate or refresh (needs the CMS and, for production, `SITE_BUILD_TOKEN`):

```bash
npm run snapshot
```

By default this also downloads article attachments into `public/attachments/`.

Options:
- `npm run snapshot -- --api http://localhost:8001/api/v1`
- `npm run snapshot -- --out ./content-snapshots`
- `npm run snapshot -- --skip-attachments`
