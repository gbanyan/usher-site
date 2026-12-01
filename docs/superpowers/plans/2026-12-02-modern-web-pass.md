# Modern web guidance pass — plan (2026-12-02)

Branch: `chore/modern-web-pass`. Status: draft for review (Fable, Codex gpt-6.2-astra, agy Gemini 4 Carbon).

## Context

- Audience: people with Usher syndrome (progressive vision **and** hearing loss). Low vision, heavy zoom / OS text scaling, screen readers (iOS VoiceOver dominant), Windows High Contrast. Accessibility outranks visual novelty.
- Site: Astro 7 static output, dark-only theme, vanilla TS islands, Cloudflare Workers Static Assets. Builds are all-or-nothing from the CMS.
- Current state is already good: repowise code health 9.1/10; `modern-web-guidance legacy-scan src` found only 3 hits (1 dialog, 2 `Error cause`). This is a ranked list of verified deviations, **not a rewrite**.
- Browser policy (none documented yet): default to the guidance rule — Baseline *widely available* without fallback; anything newer only as progressive enhancement with the guide's fallback.

## Already done (commit 614e664)

repowise index (`.repowise/`, local only, post-commit hook, MCP for Claude both profiles + Codex). Dead code removed per repowise/knip: `cn()` + `clsx` + `tailwind-merge`, `CONTENT_TYPE_LABELS`, `EN_SECTION_LABELS`, `Paginated*` types, internal exports made private; `{ cause }` in `images.ts` (legacy-scan `js/error-cause`); `@types/hast` declared; `@astrojs/check` → devDependencies; CLAUDE.md theme colours fixed.

Not deleted (false positives / not ours): `apex-redirect/worker.js` (wrangler entry), `scripts/crop-tcu-logo.mjs` (documented tool), `public/attachments/*` (paths derived in `snapshot-layout.ts`; `check:assets` is authoritative and the deploy builds from the live CMS), `public/materiel/`, untracked `public/uploads/*.jpg`.

## Findings and changes (ranked)

### 1. Search dialog — no way to close on touch (High)
- `src/components/SearchDialog.astro:16` — modal `<dialog>` has only a "ESC 關閉" hint; touch users have no Esc key and backdrop-tap is the only exit. Guides `dialog`, `light-dismiss-a-dialog`.
- Changes:
  - Add a visible close button (`<button>` with accessible name 「關閉搜尋」) in the input row.
  - Add `closedby="any"`; keep the backdrop click handler (`:281`) only when `!('closedBy' in HTMLDialogElement.prototype)` and use the guide's bounding-rect check. (closedby: limited availability, Safari lacks it → fallback required.)
  - Remove the manual focus restore (`:275`) **only if** browser-native restore covers the Cmd/Ctrl+K path; otherwise keep it (verify in Chromium + WebKit).
  - Scroll containment CSS: `dialog:modal { overscroll-behavior: contain }` + `dialog::backdrop { overflow: hidden; overscroll-behavior: contain }` (guide `prevent-page-scroll-under-modal-dialog`; progressive enhancement, no html/body lock).
  - Keyboard hint: show "⌘K" only on Apple platforms, "Ctrl K" elsewhere, and hide the shortcut hints on coarse pointers (`Header.astro:172`, `SearchDialog.astro:77`).
  - Input: `enterkeyhint="search"` (keep role=combobox and the IME `isComposing` guard).
- Verify: Playwright Chromium + WebKit at 375px: open via button, close via button, backdrop tap, Esc; focus returns to the search button.

### 2. Text scaling and zoom (High for this audience)
- Fixed pixel heights around text clip when text is enlarged: `HeroSlider.astro:60` (`h-[550px] sm:h-[650px] lg:h-[800px]`), `PageHeader.astro:33` (`h-[300px] sm:h-[400px]`), search button `h-9` (`Header.astro:157`), search input `h-14`. Guides `respect-os-text-scale`, `typography` (WCAG 1.4.4 / 1.4.10 / 1.4.12).
  - Change to rem-based `min-h-*` so the box grows with its text; the hero keeps its visual height at default text size.
- Fluid type in `global.css:94,102,107,117` uses a vw-only middle term (`clamp(2.25rem, 5vw, 3.75rem)`), which does not respond to user text size. Change to `clamp(min, Xrem + Yvw, max)` with max ≤ 2.5× min, keeping today's rendered sizes at 375px and 1440px within a few px.
- Then add `<meta name="text-scale" content="scale">` in `Head.astro` (Chrome 146+; ignored elsewhere — progressive enhancement). Root font size is not set anywhere (checked), so no double scaling.
- Verify: Playwright at 320px width and at 200% text (`page.evaluate` root font-size 32px as proxy) on /, /about, /news, an article: no clipped text, no horizontal scroll.

### 3. Forced colors and UA theming (Medium)
- `Header.astro:157` (search button) and `ArticleAttachments.astro:35` use `focus-visible:outline-none focus-visible:ring-2`. Tailwind rings are box-shadows, which Forced Colors Mode removes → no focus indicator for Windows High Contrast users. Guide `color`. Change: drop `outline-none`/ring and rely on the global `:focus-visible` outline (or an `outline` utility). Also add `@media (forced-colors: active)` keeping `:focus-visible { outline-color: Highlight }`.
- The site is dark-only but declares no `color-scheme`; scrollbars, form controls and the dialog's UA parts render light. Add `color-scheme: dark` on `:root` and `<meta name="color-scheme" content="dark">`, `accent-color: var(--color-accent)`, `<meta name="theme-color" content="#1a1a37">`. Guide `browser-ui-theming`.
- Verify: Playwright `forcedColors: 'active'` screenshot + Tab through header; computed `color-scheme`.

### 4. Header navigation semantics (Medium)
- `Header.astro:97` `aria-haspopup="true"` announces a *menu* on what is a disclosure of links (guide `navbar`: no menu roles / haspopup for site navigation). Remove.
- `Header.astro:99` and the script rewrite `aria-label` to "X，開啟子選單/關閉子選單" on every toggle. This overrides the visible label and duplicates `aria-expanded`. Remove the dynamic label (desktop and mobile); the visible text + `aria-expanded` carry name and state.
- Desktop dropdown stays open when keyboard focus tabs out of it. Add `focusout` → close when `relatedTarget` is outside the item (guide `navbar` hover-preview rules).
- Current page shown by colour only (`text-accent`), WCAG 1.4.1. Add a non-colour cue on `[aria-current="page"]` (underline / left border on mobile), ≥3:1.
- Mobile drawer (`:224`, `:364`, `:384`): `role="navigation"` on a `div` → use `<nav>`. It is a disclosure panel under a sticky header but behaves like a modal (manual focus trap + `body.style.overflow = hidden`) without making the page inert. Change to a plain disclosure: no focus trap, no body scroll lock; Esc closes and returns focus to the toggle; give the panel `max-block-size: calc(100dvh - header)` + `overflow-y: auto` so every item is reachable in short landscape viewports.
- Redundant landmark roles: `role="banner"` (`Header.astro:82`), `role="main"` (`BaseLayout.astro:45`), `role="contentinfo"` (Footer) — drop (implicit). `HeroSlider` `role="region"` on `<section aria-label>` — drop (implicit).
- Out of scope (see below): the guide's single-tree popover/anchor-positioning navbar.
- Verify: Playwright keyboard walk (Tab/Shift+Tab/Esc) desktop + 375px; WebKit; landscape 667×375 drawer scroll.

### 5. Small items (Low)
- Skip link `BaseLayout.astro:37`: its bilingual `aria-label` overrides the visible, already-localised text. Remove the `aria-label` (the visible `locale-zh`/`locale-en` span already gives the right name).
- Hero slides 2..n: add `fetchpriority="low"` alongside `loading="lazy"` (guide `optimize-image-priority`: hidden above-the-fold carousel slides). Slide 1 keeps `fetchpriority="high"`.
- Hero slide 1 source (`hero-support`) is only 944px wide but is shown at 100vw (up to 1440px+) as the LCP image → upscaled. Check whether a larger original exists in `public/images`; if not, leave it and report.
- `HeroSlider` resize listener → `ResizeObserver` on the track (snaps back to the current slide after any size change, including text scaling).
- `ScrollToTop.astro:19`: per-scroll-event listener → `IntersectionObserver` sentinel (widely available; guide `scroll-position-aware-elements` "advanced fallback"). The scroll-state container query path is Chrome-only, so not used.
- Speculation rules (guide `improve-next-page-load-performance`): `<script type="speculationrules">` prefetch same-origin `/*` with `eagerness: "moderate"`, excluding `/_pagefind/*`, `/attachments/*`, `/attachment/*`, `/files/*` and file extensions (pdf/docx/pptx/zip). Prefetch only, not prerender (the hero autoplay and Pagefind would run in prerender). Chromium-only; ignored elsewhere.
- `Head.astro:33-34`: `shortcut icon` duplicates `icon`; `apple-touch-icon` points at a 16 KB `.ico`. Generate a 180×180 PNG from the existing logo icon and point `apple-touch-icon` at it; drop `shortcut icon`.
- `ACCESSIBILITY_PLAN.md` describes the Next.js era (`HeroSlider.tsx`, old colours). Deletion candidate — reviewer opinion wanted.

## Out of scope (with reasons)

- **Single-tree popover + anchor-positioned navbar** (guide `navbar`): Popover is Baseline *newly* available (2025-01; iOS 18.3) and anchor positioning since 2026-01. Older iOS Safari users would need the polyfill plus a positioning fallback. The current disclosure pattern is widely supported; fixing its semantics (item 4) gets most of the benefit.
- **scroll-state container queries** for back-to-top: Chrome-only.
- **Carousel rebuild** (`::scroll-marker`, scroll-driven effects): current scroll-snap slider already follows the carousel guide's structure (named region, roledescription, pause, inert off-slides, reduced motion).
- **Cross-document view transitions**: Firefox lacks it; motion for low-vision users is a design call. Can be added later behind `prefers-reduced-motion: no-preference`.
- **Content-Security-Policy**: can silently break production (Pagefind WASM + dynamic import, Astro-inlined module scripts, JSON-LD, YouTube iframes, CMS image host). Needs a real-browser report-only rollout; separate task.
- **Copy changes** beyond UI chrome; LINE invite placement unchanged.

## Verification gates (all before merge)

1. `npm test`, `npm run lint`, `npm run check:content`, `npm run check:assets`.
2. `CONTENT_SOURCE=snapshot npm run build` + `npm run check:a11y`.
3. Playwright (Chromium + WebKit) against `npm run preview`: dialog, header dropdowns, drawer, slider, back-to-top at 320/375/1440px; forced-colors; reduced-motion; enlarged text.
4. Push branch → GitHub CI green.
5. CMS API reachable (`curl -sf https://member.usher.org.tw/api/v1/organization-profile`).
6. Merge to main = production deploy; `gh run watch`; check live: new markup marker (e.g. `closedby`), search works, `/blog` → `/news` 308. Rollback: `npx wrangler rollback`.

## Review log (round 1, 2026-12-02)

Reviewers: Fable (claude-fable-5-2, measured with playwright-cli on the existing dist), Codex gpt-6.2-astra (effort high, read-only), agy Gemini 4 Carbon (High). (Full reports were kept only in the session scratchpad; the triage below is the record.)

### Corrections accepted (plan was wrong)
- **Item 3 focus-ring finding is false** (Fable measured, Codex checked compiled CSS): the unlayered `:focus-visible` outline in `global.css:53` beats layered `focus-visible:outline-none`. Downgraded to dead-class cleanup. The real forced-colours bug is the search option selected by colour only (`SearchDialog.astro:83-86`), and the hero dots drawn as backgrounds.
- **Item 2 `h-*` → `min-h-*` would collapse the hero** (track measured 195px): children use `h-full`. Use a grid recipe that keeps today's 550/650/800px at default text and reserves room for the controls. `h-9`/`h-14` are already rem; the clamps already have rem bounds (Low).
- **`text-scale` meta would ship a broken header**: at root 24px the sticky header is 397px tall (logo wraps); at 32px the header row is 475px in a 375px viewport. Header reflow is now a prerequisite; the meta ships only if the header passes.
- **Focus restore must stay**: WebKit pointer-open then Esc leaves focus on BODY (Safari does not focus clicked buttons). Pass the trigger in the `open-search` event detail.
- `enterkeyhint="search"` mislabels Enter (it navigates to the active option) → `enterkeyhint="go"`.
- Scroll containment must also go on the real scroller (`SearchDialog.astro:45`).

### Dropped
- `accent-color` (no control it affects). ScrollToTop IntersectionObserver (no gain). Speculation rules (2 of 3 reviewers: no measured benefit; complicates a future CSP). Deleting `ACCESSIBILITY_PLAN.md` (linked from README/CONTRIBUTING) → add a dated "historical" note instead. Removing the dialog footer ⌘K/ESC hints is accepted; the 中文分詞 tip stays.

### Added to scope (verified in source)
- **Header reflow at large text** (logo/actions wrap; drawer `max-block-size` from `100dvh`; breakpoint script `1024px` → `64rem` to match `lg:`).
- **Carousel**: play/pause first in DOM order (controls are absolutely positioned, so visual position is unchanged); pause on mouse hover; any focus entering the slider pauses until explicit restart; drop the contradictory `aria-pressed` (label already says play/pause); announce user-initiated slide changes through a dedicated sr-only polite status instead of `aria-live` on the track; `overscroll-behavior-x: contain` on the track; ResizeObserver realigns only on width change; forced-colours borders on dots. Autoplay stays on by default (content decision for the user).
- **Header**: static name on the icon-only menu toggle; hover-then-click pins the dropdown open; the 150 ms hover-out timer never hides a dropdown holding focus; document-level Esc closes a hover-opened dropdown (WCAG 1.4.13); drawer: no focus on open, close on focus leaving the header, close on outside click, close after an `/en#…` link; `role="group"`/`aria-label` removed from submenu `<ul>`s; `aria-current="page"` only on exact matches (ancestors get the visual cue only); `lang`/`hreflang` on the language switch.
- **Search**: forced-colours outline on the selected option; result titles wrap (2 lines) instead of `truncate`; "搜尋中…" shown only if a search takes >400 ms (no live-region chatter per keystroke); count says how many of the total are shown; dialog height capped by `100dvh` (landscape / large text); SearchDialog not mounted on `/en` (no trigger there); `/contact` added to the Pagefind index (`data-pagefind-body`).
- **Sticky header offset**: `scroll-padding-top` on `html` so anchors and backwards Tab don't land under the header.
- **Language of parts on /en**: Chinese story cards and address get `lang="zh-TW"`; ArticleCard's 「發佈日期」 label and ScrollToTop's label follow the page locale.
- **Small**: `scope="col"` on `<th>` (about, document detail); `text-[11px]` → rem; `DocumentList` mobile buttons `flex-wrap`; homepage「查看更多」 also shown below each list on small screens; footer 「研究資源」 → `/research` (redirects to `/document`, duplicate) replaced by 「建議與指引」 `/guides`; skip-link `aria-label` removal raised to High (label-in-name on the first focusable of every page).
- **Docs**: record the browser-support policy in CLAUDE.md.
- **Gates**: WebKit pointer-open focus; forced `closedby` fallback branch; axe-core via Playwright if it runs cleanly; real iOS VoiceOver / text zoom and Windows High Contrast remain manual checks for the user (cannot be automated here).

### Implementation verification (round 1)
- Default text size, Chromium: header 68/80px, hero 550/800px, page header 300/400px, no horizontal scroll at 375/1440 — identical to the pre-change build.
- 200% text (root 32px proxy), Chromium and WebKit, 320 and 375px, on /, /about, /news and the longest notice: no horizontal scroll (before: 475px at 375), page headers contain their text, hero CTA clear of the controls; the header row stops being sticky when it takes more than a quarter of the viewport (before: a 529px sticky header).
- Search dialog, both engines: close button, Esc, backdrop tap, tap inside stays open; focus returns to the search button (WebKit pointer-open included); fallback path: see round 2 (the round-1 test deleted only the IDL property and left the attribute, so it did not isolate the fallback); /contact is found by search.
- Header, both engines: keyboard open, Tab out closes, hover opens, click pins, Esc closes; no `aria-haspopup`; `aria-current` only on the exact page. Landscape 667×375 drawer scrolls to its last item; Esc returns focus to the toggle.
- Carousel: focus entering stops rotation (toggle reads 播放輪播), Next announces 「第 2 / 3 張：…」, Pause is the first control.
- `npm test`, `npm run lint` (astro check + ESLint), `check:a11y`, `check:content`, `check:assets`: pass.

## Review log (round 2, implemented diff)

Reviewers: Codex gpt-6.2-astra (high) and agy Gemini 4 Carbon (High), on `git diff main...HEAD`. All findings verified and fixed:
- Carousel: the first pointer click on Pause was undone (focus-in paused, then the click toggled back) → the click decides when the toggle is pressed by a pointer; focus moving within the slider after a restart no longer re-pauses.
- Carousel: a smooth multi-slide scroll (autoplay 3 → 1) was taken for a manual swipe midway, rewriting `target` and announcing twice → scripted scrolls are tracked until they land; wheel/touch/keys take over.
- Search: the status region was `hidden` and unhidden in the same frame as its message (VoiceOver can drop it) → it stays in the tree, visually hidden when empty; per-search "searching" timer cleared in `finally`, so a load failure keeps its message; focus falls back to the search button when the opener was hidden meanwhile.
- Header: a non-sticky (tall) header kept its `100dvh` cap → removed when static; `scroll-padding-top` follows the measured header height.
- Overflow at large text on routes not covered in round 1 (/contact, /en, /faq, documents, articles): `min-w-0` on grid/flex items, `overflow-wrap: anywhere` for e-mail links and prose links, `break-word` on display headings, `break-all` on hashes. Page header vertical padding reduced on mobile.
- `lang="zh-TW"` on the Chinese address and name in the /en footer; transparent border on the back-to-top button for forced colours. (The ArticleCard 「發佈日期」 label is unchanged; on /en it sits inside a `lang="zh-TW"` list.)

Verification after round 2: every built page (51) at 24 px and 32 px root on 320 and 375 px: no horizontal scroll except 6 pages at 32 px root on 320 px (beyond the WCAG 200 % / 320 px criteria), ≤30 px, all inside CMS article content (lists, blockquotes, attachment names) or one English heading. Default sizes unchanged. Behaviour suite and the round-2 regressions pass identically in Chromium and WebKit. The `closedby` fallback, isolated (IDL property deleted and attribute removed), passes with touch taps on emulated iPhone 15 (WebKit) and Android (Chromium): backdrop tap closes, tap inside stays open. 360 px: all 51 pages clean at 24 and 32 px root. All npm gates pass.
- After deploy: the /contact 社群連結 card is excluded from Pagefind (`data-pagefind-ignore`), so site search does not surface the LINE invite (memory: keep its current visibility); 捐款/地址 still find /contact.

## Lighthouse (production, 2026-12-02, after deploy)

| Page | Perf | A11y | BP | SEO | LCP | TBT | CLS |
|---|---|---|---|---|---|---|---|
| / mobile | 99 | 100 | 96 | 100 | 1.9 s | 10 ms | 0 |
| / desktop | 100 | 100 | 96 | 100 | 0.6 s | 0 ms | 0 |
| /about mobile | 100 | 99 | 96 | 100 | 1.6 s | 0 ms | 0 |
| /news mobile | 99 | 99 | 96 | 100 | 1.9 s | 0 ms | 0 |
| article mobile | 100 | 99 | 96 | 100 | 1.6 s | 0 ms | 0 |
| article desktop | 100 | 99 | 96 | 100 | 0.6 s | 0 ms | 0 |
| /en mobile | 100 | 100 | 96 | 100 | 1.8 s | 0 ms | 0 |

Follow-up fixes: attachment links take their accessible name from their visible content (label-in-name); listing-page cards use h2 under the page h1 (heading order); card image `sizes` match the ~350 px desktop column. Not changed: Best Practices 96 is the Cloudflare Web Analytics beacon failing to load from the audit machine's network; the render-blocking stylesheet (12 KB compressed, est. 90–140 ms on mobile) is kept external for caching; heading-order on /about and some articles comes from CMS Markdown (an h4 or h3 straight after the page h1) and is a content fix.

### Not code (reported to the user)
- `/notice/20240111-first-committee` links `/files/第一屆第一次會員代表大會議程檔案.zip`, which does not exist; fix in the CMS.
