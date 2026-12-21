import { describe, expect, it } from "vitest";

import { LIMITS } from "@/shared/limits";
import { MESSAGES } from "@/shared/validation/messages";

import { adminFieldErrors, adminHref } from "./admin-common";
import { customerFlagSchema, parseCustomerListQuery } from "./admin-customers";
import {
  decisionFormInput,
  exchangeDecisionSchema,
  exchangeReceivedSchema,
  receivedFormInput,
} from "./admin-exchanges";
import {
  orderListHref,
  orderStatusChangeSchema,
  parseOrderListQuery,
  recordReturnSchema,
  returnFormInput,
} from "./admin-orders";
import { parseReportQuery, reportExportHref } from "./admin-reports";
import { SETTINGS_MESSAGES, settingsFormSchema } from "./admin-settings";

const errors = (result: { success: boolean; error?: unknown }) => {
  if (result.success) throw new Error("expected invalid input");
  return adminFieldErrors(result.error as Parameters<typeof adminFieldErrors>[0]);
};

describe("order list URL", () => {
  it("parses filters and drops invalid ones", () => {
    expect(
      parseOrderListQuery({
        status: "NEW",
        zona: "MARS",
        od: "2026-12-31",
        do: "2026-12-01",
        q: "  amra ",
        stranica: "-2",
      }),
    ).toEqual({
      status: "NEW",
      zone: null,
      from: "2026-12-01",
      to: "2026-12-31",
      q: "amra",
      page: 1,
    });
    expect(parseOrderListQuery({ od: "2026-02-30", q: "x".repeat(101) })).toMatchObject({
      from: null,
      q: null,
    });
  });

  it("builds short links", () => {
    expect(orderListHref({ status: "NEW", page: 1 })).toBe("/admin/narudzbe?status=NEW");
    expect(orderListHref({ q: "a&b", page: 3 })).toBe("/admin/narudzbe?q=a%26b&stranica=3");
    expect(adminHref("/admin", {})).toBe("/admin");
  });
});

describe("orderStatusChangeSchema", () => {
  const base = { orderId: "o1", from: "PACKED" };

  it("requires courier and tracking number for SHIPPED", () => {
    expect(
      errors(orderStatusChangeSchema.safeParse({ ...base, to: "SHIPPED", trackingNumber: "  " })),
    ).toEqual({ courierName: MESSAGES.required, trackingNumber: MESSAGES.required });
  });

  it("requires a reason for CANCELLED only", () => {
    expect(errors(orderStatusChangeSchema.safeParse({ ...base, to: "CANCELLED" }))).toEqual({
      reason: MESSAGES.required,
    });
    expect(orderStatusChangeSchema.parse({ orderId: "o1", from: "NEW", to: "CONFIRMED" })).toEqual({
      orderId: "o1",
      from: "NEW",
      to: "CONFIRMED",
      courierName: null,
      trackingNumber: null,
      reason: null,
    });
  });
});

describe("recordReturnSchema", () => {
  const form = (fields: Record<string, string>) => {
    const data = new FormData();
    for (const [name, value] of Object.entries(fields)) data.set(name, value);
    return returnFormInput(data);
  };
  const base = { orderId: "o1", reason: "WRONG_SIZE", refundMethod: "CASH_IN_STORE" };

  it("reads per-item fields and drops zero quantities", () => {
    const parsed = recordReturnSchema.parse(
      form({
        ...base,
        "kolicina:a": "2",
        "stanje:a": "WRITE_OFF",
        "moguce:a": "3",
        "kolicina:b": "0",
        "stanje:b": "RESTOCK",
        "moguce:b": "1",
        includeShipping: "on",
      }),
    );
    expect(parsed.items).toEqual([
      { orderItemId: "a", quantity: 2, condition: "WRITE_OFF", seenReturnable: 3 },
    ]);
    expect(parsed.includeShipping).toBe(true);
    expect(parsed.internalNote).toBeNull();
  });

  it("needs at least one item", () => {
    const input = form({ ...base, "kolicina:a": "0", "stanje:a": "RESTOCK", "moguce:a": "1" });
    expect(errors(recordReturnSchema.safeParse(input))).toHaveProperty("items");
  });
});

describe("exchange forms", () => {
  it("requires a message for a rejection", () => {
    const input = { requestId: "r1", decision: "REJECT", message: " " };
    expect(errors(exchangeDecisionSchema.safeParse(input))).toEqual({ message: MESSAGES.required });
    expect(exchangeDecisionSchema.parse({ ...input, decision: "APPROVE" })).toEqual({
      requestId: "r1",
      decision: "APPROVE",
      message: null,
      replacements: [],
    });
  });

  it("reads per-item selects", () => {
    const data = new FormData();
    data.set("requestId", "r1");
    data.set("decision", "APPROVE");
    data.set("zamjena:i1", "v2");
    data.set("stanje:i1", "RESTOCK");
    expect(exchangeDecisionSchema.parse(decisionFormInput(data)).replacements).toEqual([
      { itemId: "i1", newVariantId: "v2" },
    ]);
    expect(exchangeReceivedSchema.parse(receivedFormInput(data)).items).toEqual([
      { itemId: "i1", condition: "RESTOCK" },
    ]);
  });
});

describe("customers", () => {
  it("requires a reason when flagging, not when unflagging", () => {
    expect(errors(customerFlagSchema.safeParse({ userId: "u", flagged: "da" }))).toEqual({
      reason: MESSAGES.required,
    });
    expect(customerFlagSchema.parse({ userId: "u", flagged: "ne" }).flagged).toBe(false);
    expect(parseCustomerListQuery({ prikaz: "x" }).filter).toBeNull();
  });
});

describe("report period", () => {
  it("defaults to the last 30 days and swaps reversed bounds", () => {
    expect(parseReportQuery({}, "2026-12-30")).toEqual({
      from: "2026-12-01",
      to: "2026-12-30",
      group: "dan",
    });
    expect(parseReportQuery({ od: "2026-05-02", do: "2026-05-01" }, "2026-12-30")).toMatchObject({
      from: "2026-05-01",
      to: "2026-05-02",
    });
  });

  it("limits the length", () => {
    const { from, to } = parseReportQuery({ od: "2001-01-01", do: "2026-01-01" }, "2026-12-30");
    expect(to).toBe("2026-01-01");
    expect(from > "2022-12-01").toBe(true);
    expect(reportExportHref("artikli", { from, to, group: "mjesec" })).toContain("vrsta=artikli");
  });
});

describe("settingsFormSchema", () => {
  const valid = {
    kakanjFee: "0",
    bihFee: "10,50",
    freeShippingThreshold: "",
    courierName: "EuroExpress",
    trackingUrl: "",
    stockLowThreshold: "3",
    exchangeWindowDays: "14",
    shopName: "Luna Star",
    shopStreet: "Branilaca bb",
    shopPostalCode: "72240",
    shopCity: "Kakanj",
    shopPhone: "060 000 000",
    shopHours: "Pon–sub: 09–19 h",
    adminEmail: "",
  };

  it("converts KM to feninga and keeps the phone as typed", () => {
    expect(settingsFormSchema.parse({ ...valid, freeShippingThreshold: "150" })).toMatchObject({
      kakanjFee: 0,
      bihFee: 1050,
      freeShippingThreshold: 15_000,
      stockLowThreshold: 3,
      shopPhone: "060 000 000",
    });
    expect(settingsFormSchema.parse(valid).freeShippingThreshold).toBeNull();
  });

  it.each([
    ["bihFee", "deset", SETTINGS_MESSAGES.amount],
    ["bihFee", "", MESSAGES.required],
    ["bihFee", "100,01", SETTINGS_MESSAGES.feeMax],
    ["freeShippingThreshold", "0", SETTINGS_MESSAGES.threshold],
    ["trackingUrl", "http://a.ba/{{trackingNumber}}", SETTINGS_MESSAGES.trackingUrl],
    ["stockLowThreshold", "-1", MESSAGES.invalidNumber],
    ["exchangeWindowDays", "0", MESSAGES.minNumber(LIMITS.EXCHANGE_WINDOW_DAYS_MIN)],
    ["shopPhone", "123", MESSAGES.invalidPhone],
    ["adminEmail", "nije-email", MESSAGES.invalidEmail],
  ])("%s = %j → %s", (field, value, message) => {
    expect(errors(settingsFormSchema.safeParse({ ...valid, [field]: value }))).toEqual({
      [field]: message,
    });
  });
});
