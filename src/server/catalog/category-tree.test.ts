import { describe, expect, it } from "vitest";

import {
  buildCategoryTree,
  categoryPath,
  countByRootCategory,
  descendantIds,
  type CategoryRow,
} from "./category-tree";

const cat = (id: string, parentId: string | null, position = 0, isVisible = true): CategoryRow => ({
  id,
  parentId,
  name: id.toUpperCase(),
  slug: id,
  description: null,
  seoTitle: null,
  seoDescription: null,
  imageUrl: null,
  position,
  isVisible,
});

const rows = [
  cat("muskarci", null, 1),
  cat("zene", null, 0),
  cat("zene-haljine", "zene", 1),
  cat("zene-jakne", "zene", 0),
  cat("zene-jakne-zimske", "zene-jakne", 0),
  cat("skriveno", null, 2, false),
  cat("skriveno-dijete", "skriveno", 0),
  cat("zene-skriveno", "zene", 2, false),
];

describe("buildCategoryTree", () => {
  const tree = buildCategoryTree(rows);

  it("orders roots and children by position", () => {
    expect(tree.roots.map((r) => r.slug)).toEqual(["zene", "muskarci"]);
    expect(tree.roots[0]!.children.map((c) => c.slug)).toEqual(["zene-jakne", "zene-haljine"]);
  });

  it("hides hidden categories with their whole subtree", () => {
    expect(tree.bySlug.skriveno).toBeUndefined();
    expect(tree.bySlug["skriveno-dijete"]).toBeUndefined();
    expect(tree.bySlug["zene-skriveno"]).toBeUndefined();
  });

  it("collects descendants and the breadcrumb path", () => {
    expect(descendantIds(tree.bySlug.zene!).sort()).toEqual(
      ["zene", "zene-haljine", "zene-jakne", "zene-jakne-zimske"].sort(),
    );
    expect(categoryPath(tree, "zene-jakne-zimske").map((n) => n.slug)).toEqual([
      "zene",
      "zene-jakne",
      "zene-jakne-zimske",
    ]);
    expect(categoryPath(tree, "nema")).toEqual([]);
  });

  it("survives cycles and orphans", () => {
    const t = buildCategoryTree([cat("a", "b"), cat("b", "a"), cat("orphan", "missing")]);
    expect(t.roots.map((r) => r.slug)).toEqual(["orphan"]);
  });
});

describe("countByRootCategory", () => {
  const tree = buildCategoryTree(rows);

  it("counts products under each top-level category in navigation order", () => {
    const ids = ["zene-jakne-zimske", "muskarci", "zene-haljine", "zene", "muskarci"];
    expect(countByRootCategory(tree, ids)).toEqual([
      { slug: "zene", name: "ZENE", count: 3 },
      { slug: "muskarci", name: "MUSKARCI", count: 2 },
    ]);
  });

  it("skips hidden and unknown categories and empty roots", () => {
    expect(countByRootCategory(tree, ["skriveno-dijete", "zene-skriveno", "nema"])).toEqual([]);
    expect(countByRootCategory(tree, ["zene-jakne"])).toEqual([
      { slug: "zene", name: "ZENE", count: 1 },
    ]);
  });
});
