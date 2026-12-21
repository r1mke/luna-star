import { describe, expect, it } from "vitest";

import { flattenCategories, subtreeIds, wouldCreateCycle } from "./category-rules";
import { moveItem } from "./ordering";

const cat = (id: string, parentId: string | null, position = 0) => ({
  id,
  parentId,
  position,
  name: id,
});

describe("category rules", () => {
  const tree = [
    cat("b", "a"),
    cat("a", null, 1),
    cat("c", "b"),
    cat("z", null, 0),
    cat("d", "a", 1),
  ];

  it("detects direct and indirect cycles", () => {
    expect(wouldCreateCycle(tree, "a", "a")).toBe(true);
    expect(wouldCreateCycle(tree, "a", "c")).toBe(true);
    expect(wouldCreateCycle(tree, "c", "z")).toBe(false);
    expect(wouldCreateCycle(tree, "a", null)).toBe(false);
  });
  it("treats an existing loop above the new parent as a cycle", () => {
    expect(wouldCreateCycle([cat("x", "y"), cat("y", "x"), cat("n", null)], "n", "x")).toBe(true);
  });
  it("flattens depth-first in display order", () => {
    expect(flattenCategories(tree).map((c) => `${c.depth}${c.id}`)).toEqual([
      "0z",
      "0a",
      "1b",
      "2c",
      "1d",
    ]);
  });
  it("lists orphans at the top level", () => {
    expect(flattenCategories([cat("o", "missing")])[0]?.depth).toBe(0);
  });
  it("collects a subtree", () => {
    expect(subtreeIds(tree, "a").sort()).toEqual(["a", "b", "c", "d"]);
  });
});

describe("moveItem", () => {
  it("swaps neighbours and stops at the edges", () => {
    expect(moveItem(["a", "b", "c"], "b", "up")).toEqual(["b", "a", "c"]);
    expect(moveItem(["a", "b", "c"], "b", "down")).toEqual(["a", "c", "b"]);
    expect(moveItem(["a", "b"], "a", "up")).toBeNull();
    expect(moveItem(["a", "b"], "b", "down")).toBeNull();
    expect(moveItem(["a"], "x", "down")).toBeNull();
  });
  it("moves within a group and keeps other items in place", () => {
    expect(moveItem(["a", "x", "b"], "b", "up", ["a", "b"])).toEqual(["b", "x", "a"]);
  });
});
