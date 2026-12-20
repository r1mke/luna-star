import { describe, expect, it } from "vitest";

import { escapeHtml } from "./escape";

describe("escapeHtml", () => {
  it("escapes the five HTML-significant characters", () => {
    expect(escapeHtml(`<a href="x" title='y'>&</a>`)).toBe(
      "&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;",
    );
  });

  it("escapes already-escaped and nested input again (no decoding)", () => {
    expect(escapeHtml("&lt;script&gt;")).toBe("&amp;lt;script&amp;gt;");
    expect(escapeHtml(escapeHtml("<b>"))).toBe("&amp;lt;b&amp;gt;");
    expect(escapeHtml("<<script>script>")).toBe("&lt;&lt;script&gt;script&gt;");
  });

  it("keeps Bosnian letters and plain text", () => {
    expect(escapeHtml("Čađavić Šuljić Žana")).toBe("Čađavić Šuljić Žana");
  });

  it("handles null, undefined and numbers", () => {
    expect(escapeHtml(null)).toBe("");
    expect(escapeHtml(undefined)).toBe("");
    expect(escapeHtml(42)).toBe("42");
  });
});
