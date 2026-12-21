import { describe, expect, it } from "vitest";

import { isTrackingTemplate, trackingLink } from "./tracking";

describe("tracking template", () => {
  it("accepts https URLs with the placeholder", () => {
    expect(isTrackingTemplate("https://kurir.example/prati?broj={{trackingNumber}}")).toBe(true);
    expect(isTrackingTemplate("https://kurir.example/{{trackingNumber}}")).toBe(true);
  });

  it.each([
    "",
    "https://kurir.example/prati",
    "http://kurir.example/{{trackingNumber}}",
    "javascript:alert('{{trackingNumber}}')",
    "https://{{trackingNumber}}.example/",
    "https://user:pass@kurir.example/{{trackingNumber}}",
    "/{{trackingNumber}}",
  ])("rejects %j", (template) => {
    expect(isTrackingTemplate(template)).toBe(false);
    expect(trackingLink(template, "123")).toBeNull();
  });

  it("encodes the tracking number", () => {
    expect(trackingLink("https://kurir.example/{{trackingNumber}}", "A/1 &x")).toBe(
      "https://kurir.example/A%2F1%20%26x",
    );
    expect(trackingLink("https://kurir.example/{{trackingNumber}}", "")).toBeNull();
  });
});
