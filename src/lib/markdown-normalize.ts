/**
 * CMS exports occasionally wrap a valid external link over multiple lines
 * ("[text](\n  https://...\n)"). Collapse it before parsing or checking.
 * Shared by the build-time renderer (markdown.ts) and scripts/check-markdown.mjs;
 * no imports so Node can load it from scripts.
 */
export function normalizeMultilineLinks(markdown: string): string {
  return markdown.replace(/\[([^\]]+)\]\(\s*(https?:\/\/[^\s)]+)\s*\)/g, "[$1]($2)");
}
