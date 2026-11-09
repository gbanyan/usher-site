// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_PAGE_SIZE,
  PAGINATION_ATTRS,
  initPagination,
  paginationRootAttrs,
  paginationShellAttrs,
} from "./paginated-dom";

function setAttrs(element: Element, attrs: Record<string, string | number>) {
  for (const [name, value] of Object.entries(attrs)) {
    element.setAttribute(name, String(value));
  }
}

/** The nav shell, built the way PaginationControls.astro renders it. */
function buildShell() {
  const nav = document.createElement("nav");
  setAttrs(nav, paginationShellAttrs.nav);
  nav.hidden = true;
  const status = document.createElement("p");
  status.setAttribute("aria-live", "polite");
  setAttrs(status, paginationShellAttrs.status);
  const controls = document.createElement("div");
  setAttrs(controls, paginationShellAttrs.controls);
  nav.append(status, controls);
  return nav;
}

/** A root with one list per entry in `groupSizes`, like PaginatedGrid / DocumentList. */
function buildFixture(groupSizes: number[], pageSize?: number) {
  const root = document.createElement("div");
  setAttrs(root, paginationRootAttrs(pageSize));
  const groups = groupSizes.map((size, groupIndex) => {
    const list = document.createElement("ul");
    const items = Array.from({ length: size }, (_, index) => {
      const item = document.createElement("li");
      item.textContent = `g${groupIndex}-${index + 1}`;
      list.append(item);
      return item;
    });
    root.append(list);
    return items;
  });
  root.append(buildShell());
  document.body.append(root);

  const nav = root.querySelector<HTMLElement>(`[${PAGINATION_ATTRS.nav}]`)!;
  const status = root.querySelector<HTMLElement>(`[${PAGINATION_ATTRS.status}]`)!;
  const controls = root.querySelector<HTMLElement>(`[${PAGINATION_ATTRS.controls}]`)!;
  const button = (key: string) => controls.querySelector<HTMLButtonElement>(`[data-key="${key}"]`);
  const visible = (group = 0) => groups[group].filter((item) => !item.hidden).map((item) => item.textContent);

  return { root, groups, nav, status, controls, button, visible };
}

const labels = (from: number, to: number, group = 0) =>
  Array.from({ length: to - from + 1 }, (_, index) => `g${group}-${from + index}`);

afterEach(() => {
  document.body.replaceChildren();
});

describe("initPagination", () => {
  it("shows only the first page and reveals the nav", () => {
    const f = buildFixture([25]);
    initPagination(f.root, f.groups);

    expect(f.root.getAttribute(PAGINATION_ATTRS.pageSize)).toBe(String(DEFAULT_PAGE_SIZE));
    expect(f.visible()).toEqual(labels(1, 12));
    expect(f.nav.hidden).toBe(false);
    expect(f.status.textContent).toBe("顯示第 1–12 筆，共 25 筆");
    expect(f.button("prev")?.disabled).toBe(true);
    expect(f.button("next")?.disabled).toBe(false);
    expect(f.button("page:1")?.getAttribute("aria-current")).toBe("page");
    expect(f.button("page:2")?.hasAttribute("aria-current")).toBe(false);
    expect(f.button("next")?.getAttribute("aria-label")).toBe("下一頁，共 3 頁");
  });

  it("falls back to the default page size when the root sets none", () => {
    const f = buildFixture([DEFAULT_PAGE_SIZE + 1]);
    f.root.removeAttribute(PAGINATION_ATTRS.pageSize);
    initPagination(f.root, f.groups);

    expect(f.visible()).toEqual(labels(1, DEFAULT_PAGE_SIZE));
  });

  it("leaves everything visible and the nav hidden when one page suffices", () => {
    const f = buildFixture([12]);
    initPagination(f.root, f.groups);

    expect(f.visible()).toEqual(labels(1, 12));
    expect(f.nav.hidden).toBe(true);
    expect(f.status.textContent).toBe("");
    expect(f.controls.children).toHaveLength(0);
  });

  it("does nothing without the nav shell", () => {
    const f = buildFixture([25]);
    f.nav.remove();
    initPagination(f.root, f.groups);

    expect(f.visible()).toEqual(labels(1, 25));
  });

  it("steps forward with next and keeps focus on it", () => {
    const f = buildFixture([25]);
    initPagination(f.root, f.groups);

    f.button("next")!.click();

    expect(f.visible()).toEqual(labels(13, 24));
    expect(f.status.textContent).toBe("顯示第 13–24 筆，共 25 筆");
    expect(f.button("prev")?.disabled).toBe(false);
    expect(f.button("next")?.disabled).toBe(false);
    expect(f.button("page:2")?.getAttribute("aria-current")).toBe("page");
    expect(document.activeElement).toBe(f.button("next"));
  });

  it("moves focus to prev when next becomes disabled on the last page", () => {
    const f = buildFixture([25]);
    initPagination(f.root, f.groups);

    f.button("next")!.click();
    f.button("next")!.click();

    expect(f.visible()).toEqual(labels(25, 25));
    expect(f.status.textContent).toBe("顯示第 25–25 筆，共 25 筆");
    expect(f.button("next")?.disabled).toBe(true);
    expect(document.activeElement).toBe(f.button("prev"));
  });

  it("steps back with prev and moves focus to next on the first page", () => {
    const f = buildFixture([25]);
    initPagination(f.root, f.groups);

    f.button("page:3")!.click();
    f.button("prev")!.click();

    expect(f.visible()).toEqual(labels(13, 24));
    expect(document.activeElement).toBe(f.button("prev"));

    f.button("prev")!.click();

    expect(f.visible()).toEqual(labels(1, 12));
    expect(f.status.textContent).toBe("顯示第 1–12 筆，共 25 筆");
    expect(f.button("prev")?.disabled).toBe(true);
    expect(document.activeElement).toBe(f.button("next"));
  });

  it("jumps to a page button and keeps focus on that page's button", () => {
    const f = buildFixture([25]);
    initPagination(f.root, f.groups);

    f.button("page:3")!.click();

    expect(f.visible()).toEqual(labels(25, 25));
    expect(f.button("page:3")?.getAttribute("aria-current")).toBe("page");
    expect(f.button("page:1")?.hasAttribute("aria-current")).toBe(false);
    expect(document.activeElement).toBe(f.button("page:3"));
  });

  it("does not move focus on the initial render", () => {
    const f = buildFixture([25]);
    initPagination(f.root, f.groups);

    expect(document.activeElement).toBe(document.body);
  });

  it("collapses long ranges with hidden ellipses", () => {
    const f = buildFixture([100], 10);
    initPagination(f.root, f.groups);

    f.button("page:10")!.click();
    f.button("prev")!.click();
    f.button("prev")!.click();
    f.button("prev")!.click();
    f.button("prev")!.click();

    expect(f.visible()).toEqual(labels(51, 60));
    const parts = Array.from(f.controls.children).map((node) =>
      node instanceof HTMLButtonElement ? node.dataset.key : `gap:${node.getAttribute("aria-hidden")}`
    );
    expect(parts).toEqual([
      "prev",
      "page:1",
      "gap:true",
      "page:5",
      "page:6",
      "page:7",
      "gap:true",
      "page:10",
      "next",
    ]);
  });

  it("pages parallel groups (table rows and mobile cards) together", () => {
    const f = buildFixture([23, 23], 10);
    initPagination(f.root, f.groups);

    expect(f.visible(0)).toEqual(labels(1, 10, 0));
    expect(f.visible(1)).toEqual(labels(1, 10, 1));
    expect(f.status.textContent).toBe("顯示第 1–10 筆，共 23 筆");

    f.button("page:3")!.click();

    expect(f.visible(0)).toEqual(labels(21, 23, 0));
    expect(f.visible(1)).toEqual(labels(21, 23, 1));
    expect(f.status.textContent).toBe("顯示第 21–23 筆，共 23 筆");
  });
});
