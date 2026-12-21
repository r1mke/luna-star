import { describe, expect, it } from "vitest";

import { trackingLink } from "./tracking";

describe("trackingLink", () => {
  it("fills in and encodes the number", () => {
    expect(trackingLink("https://kurir.ba/t?b={{trackingNumber}}", " AB 1&x=2 ")).toBe(
      "https://kurir.ba/t?b=AB%201%26x%3D2",
    );
  });
  it.each([
    ["", "123"],
    ["https://kurir.ba/", "123"],
    ["https://kurir.ba/{{trackingNumber}}", " "],
    ["javascript:alert('{{trackingNumber}}')", "123"],
    ["nije link {{trackingNumber}}", "123"],
  ])("%j + %j → no link", (template, number) => {
    expect(trackingLink(template, number)).toBeNull();
  });
});
