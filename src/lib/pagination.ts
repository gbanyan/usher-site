export type PaginationPage = number | "ellipsis-start" | "ellipsis-end";

export function getPaginationPages(
  currentPage: number,
  totalPages: number
): PaginationPage[] {
  const safeTotalPages = Math.max(1, Math.floor(totalPages));
  const safeCurrentPage = Math.min(
    Math.max(1, Math.floor(currentPage) || 1),
    safeTotalPages
  );

  if (safeTotalPages <= 7) {
    return Array.from({ length: safeTotalPages }, (_, index) => index + 1);
  }

  const candidates = new Set([
    1,
    safeTotalPages,
    safeCurrentPage - 1,
    safeCurrentPage,
    safeCurrentPage + 1,
  ]);
  const pages = Array.from(candidates)
    .filter((page) => page >= 1 && page <= safeTotalPages)
    .sort((a, b) => a - b);
  const result: PaginationPage[] = [];

  pages.forEach((page, index) => {
    const previous = pages[index - 1];
    if (previous && page - previous > 1) {
      result.push(index === 1 ? "ellipsis-start" : "ellipsis-end");
    }
    result.push(page);
  });

  return result;
}
