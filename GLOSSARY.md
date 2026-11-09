# usher-site

The public website of 台灣尤塞氏症暨視聽弱協會. Articles are written in the CMS and published here as static pages grouped into sections.

## Articles

**Article**:
A piece of CMS content of type blog, notice or related news, published on its own detail page.
_Avoid_: post, entry

**Section** (分區):
The family an article's detail page belongs to: blog, notice, related news, story or guides. Every article belongs to exactly one section.
_Avoid_: type (the CMS content type is only one input to the section), category

**Listing** (列表):
A page that lists the articles of one or more sections: 活動與公告 (`/news`, covering blog and notice), 病友故事, 建議與指引 and 相關報導. Blog and notice have no listing of their own.
_Avoid_: index, archive

**Curated category** (精選分類):
A CMS category that moves a blog article out of 活動與公告 into its own section: `story` (病友故事) and `guides` (建議與指引). When an article carries both, guides wins.
_Avoid_: tag, featured category

**Canonical URL** (正式網址):
The single address of an article: the only one built, linked from cards and listed in the sitemap. Derived from its section.
_Avoid_: permalink, base path

**活動與公告** (News):
The listing of every notice plus every blog article without a curated category. The homepage 最新消息 block shows its newest entries.
_Avoid_: latest posts, blog
