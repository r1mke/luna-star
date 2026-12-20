import { describe, expect, it } from "vitest";

import { DomainError } from "./errors";
import { DEFAULT_SHIPPING_SETTINGS, orderTotal, shippingFee, zoneForCity } from "./shipping";
import type { ShippingZone } from "./types";

describe("shippingFee", () => {
  it("uses the documented defaults: Kakanj free, rest of BiH 10 KM, no threshold", () => {
    expect(DEFAULT_SHIPPING_SETTINGS).toEqual({
      kakanjFee: 0,
      bihFee: 1000,
      freeShippingThreshold: null,
    });
    const settings = DEFAULT_SHIPPING_SETTINGS;
    expect(shippingFee({ zone: "KAKANJ", itemsTotal: 3990, settings })).toBe(0);
    expect(shippingFee({ zone: "BIH", itemsTotal: 3990, settings })).toBe(1000);
    expect(shippingFee({ zone: "BIH", itemsTotal: 10_000_000, settings })).toBe(1000);
  });

  it("is free at or above the threshold", () => {
    const settings = { kakanjFee: 300, bihFee: 1000, freeShippingThreshold: 10000 };
    expect(shippingFee({ zone: "BIH", itemsTotal: 9999, settings })).toBe(1000);
    expect(shippingFee({ zone: "BIH", itemsTotal: 10000, settings })).toBe(0);
    expect(shippingFee({ zone: "KAKANJ", itemsTotal: 9999, settings })).toBe(300);
    expect(shippingFee({ zone: "KAKANJ", itemsTotal: 10001, settings })).toBe(0);
  });

  it("validates amounts and zone", () => {
    const settings = DEFAULT_SHIPPING_SETTINGS;
    expect(() => shippingFee({ zone: "BIH", itemsTotal: -1, settings })).toThrow(DomainError);
    expect(() =>
      shippingFee({ zone: "BIH", itemsTotal: 0, settings: { ...settings, bihFee: 9.5 } }),
    ).toThrow(DomainError);
    expect(() =>
      shippingFee({
        zone: "BIH",
        itemsTotal: 0,
        settings: { ...settings, freeShippingThreshold: -1 },
      }),
    ).toThrow(DomainError);
    expect(() => shippingFee({ zone: "MARS" as ShippingZone, itemsTotal: 0, settings })).toThrow(
      /unknown shipping zone/,
    );
  });
});

describe("zoneForCity / orderTotal", () => {
  it("passes the city's zone through", () => {
    expect(zoneForCity({ zone: "KAKANJ" })).toBe("KAKANJ");
    expect(zoneForCity({ zone: "BIH" })).toBe("BIH");
  });

  it("adds items and shipping", () => {
    expect(orderTotal(7980, 1000)).toBe(8980);
    expect(() => orderTotal(7980, -1)).toThrow(DomainError);
  });
});
