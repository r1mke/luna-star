import { describe, expect, it } from "vitest";

import { isActiveNavItem } from "./nav-active";

describe("isActiveNavItem", () => {
  it("matches the dashboard only exactly", () => {
    expect(isActiveNavItem("/admin", "/admin")).toBe(true);
    expect(isActiveNavItem("/admin", "/admin/narudzbe")).toBe(false);
  });

  it("matches a section and its subpages, not a common prefix", () => {
    expect(isActiveNavItem("/admin/narudzbe", "/admin/narudzbe")).toBe(true);
    expect(isActiveNavItem("/admin/narudzbe", "/admin/narudzbe/abc")).toBe(true);
    expect(isActiveNavItem("/admin/narudzbe", "/admin/narudzbe-stare")).toBe(false);
  });
});
