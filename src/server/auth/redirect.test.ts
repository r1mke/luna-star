import { describe, expect, it } from "vitest";

import { safeAdminRedirect, safeRedirect } from "./redirect";

describe("safeRedirect", () => {
  it.each([
    ["/", "/"],
    ["/moj-nalog", "/moj-nalog"],
    ["/kategorija/haljine?velicina=M#top", "/kategorija/haljine?velicina=M#top"],
    ["/a/../b", "/b"],
  ])("allows same-origin path %s", (input, expected) => {
    expect(safeRedirect(input)).toBe(expected);
  });

  it.each([
    "//evil.com",
    "//evil.com/path",
    "https://evil.com",
    "http://evil.com",
    "javascript:alert(1)",
    "/\\evil.com",
    "/\\/evil.com",
    "\\\\evil.com",
    "/\t/evil.com",
    "/\n/evil.com",
    " /moj-nalog",
    "moj-nalog",
    "",
    "/" + "a".repeat(1001),
  ])("rejects %j", (input) => {
    expect(safeRedirect(input, "/fallback")).toBe("/fallback");
  });

  it("rejects non-strings", () => {
    expect(safeRedirect(undefined)).toBe("/");
    expect(safeRedirect(null, "/x")).toBe("/x");
    expect(safeRedirect(["/a"], "/x")).toBe("/x");
  });
});

describe("safeAdminRedirect", () => {
  it("keeps admin paths", () => {
    expect(safeAdminRedirect("/admin/narudzbe?status=NEW")).toBe("/admin/narudzbe?status=NEW");
    expect(safeAdminRedirect("/admin")).toBe("/admin");
  });

  it.each([
    "/",
    "/administrator",
    "/moj-nalog",
    "//evil.com",
    "/admin/prijava",
    "https://evil.com/admin",
  ])("falls back to /admin for %s", (input) => {
    expect(safeAdminRedirect(input)).toBe("/admin");
  });
});
