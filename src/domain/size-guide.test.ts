import { describe, expect, it } from "vitest";

import { sizeGuideFor } from "./size-guide";

describe("sizeGuideFor", () => {
  it("has a guide for every seeded size system with sizes to choose", () => {
    for (const name of [
      "Odjeća S–XXL",
      "Kompleti 1–3",
      "Obuća žene 36–41",
      "Obuća muškarci 39–46",
      "Djeca po uzrastu",
      "Bebe po mjesecima",
    ]) {
      const guide = sizeGuideFor(name);
      expect(guide, name).not.toBeNull();
      for (const row of guide!.rows) expect(row).toHaveLength(guide!.columns.length);
    }
  });
  it("has none for one-size products or unknown systems", () => {
    expect(sizeGuideFor("Bez veličine")).toBeNull();
    expect(sizeGuideFor("Nepoznato")).toBeNull();
  });
});
