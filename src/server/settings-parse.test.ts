import { describe, expect, it } from "vitest";

import { SETTING_KEYS } from "@/server/settings-keys";

import { parseShopSettings } from "./settings-parse";

describe("parseShopSettings", () => {
  it("uses defaults when nothing is stored", () => {
    const s = parseShopSettings({});
    expect(s.shipping).toMatchObject({ kakanjFee: 0, bihFee: 1000, freeShippingThreshold: null });
    expect(s.exchangeWindowDays).toBe(14);
  });

  it("parses stored values", () => {
    const s = parseShopSettings({
      [SETTING_KEYS.shippingBihFee]: "1200",
      [SETTING_KEYS.shippingFreeThreshold]: "15000",
      [SETTING_KEYS.stockLowThreshold]: "2",
    });
    expect(s.shipping.bihFee).toBe(1200);
    expect(s.shipping.freeShippingThreshold).toBe(15000);
    expect(s.stockLowThreshold).toBe(2);
  });

  it("falls back on invalid numbers and treats empty/0 threshold as disabled", () => {
    const s = parseShopSettings({
      [SETTING_KEYS.shippingBihFee]: "abc",
      [SETTING_KEYS.shippingFreeThreshold]: "",
    });
    expect(s.shipping.bihFee).toBe(1000);
    expect(s.shipping.freeShippingThreshold).toBeNull();
    expect(
      parseShopSettings({ [SETTING_KEYS.shippingFreeThreshold]: "0" }).shipping
        .freeShippingThreshold,
    ).toBeNull();
  });
});
