import { getArticle, getAllArticles } from "./api";
import { ARTICLE_CONTENT_TYPES, ARTICLE_SECTION_CONFIG, hasCuratedConflict, sectionOf } from "./article-sections";
import { mapWithConcurrency } from "./concurrency";

const CONCURRENCY = 8;

/**
 * getStaticPaths for src/pages/[section]/[slug].astro: one detail page per
 * article, at its canonical URL. Errors propagate so the build fails
 * all-or-nothing.
 */
export async function getArticleDetailPaths() {
  const lists = await Promise.all(ARTICLE_CONTENT_TYPES.map((type) => getAllArticles({ type })));
  const summaries = lists.flat();

  for (const summary of summaries) {
    if (hasCuratedConflict(summary)) {
      console.warn(
        `[article-sections] "${summary.slug}" carries both story and guides categories; it is published under /guides only.`
      );
    }
  }

  const results = await mapWithConcurrency(summaries, CONCURRENCY, (summary) => getArticle(summary.slug));

  return summaries.map((summary, index) => {
    const section = sectionOf(summary);
    return {
      params: { section: ARTICLE_SECTION_CONFIG[section].path.slice(1), slug: summary.slug },
      props: { section, article: results[index].data, related: results[index].related },
    };
  });
}
