import { describe, expect, it } from "vitest";

import { customerStats, moderationDenial } from "./customers";

describe("moderationDenial", () => {
  const user = (id: string, role: "CUSTOMER" | "STAFF" | "OWNER") => ({ id, role });

  it("never allows moderating yourself", () => {
    expect(moderationDenial(user("1", "OWNER"), user("1", "OWNER"))).toBe("SELF");
    expect(moderationDenial(user("1", "STAFF"), user("1", "STAFF"))).toBe("SELF");
  });

  it("limits staff to customers", () => {
    expect(moderationDenial(user("1", "STAFF"), user("2", "CUSTOMER"))).toBeNull();
    expect(moderationDenial(user("1", "STAFF"), user("2", "STAFF"))).toBe("ADMIN_ACCOUNT");
    expect(moderationDenial(user("1", "STAFF"), user("2", "OWNER"))).toBe("ADMIN_ACCOUNT");
  });

  it("lets owners moderate everyone else and customers nobody", () => {
    expect(moderationDenial(user("1", "OWNER"), user("2", "STAFF"))).toBeNull();
    expect(moderationDenial(user("1", "CUSTOMER"), user("2", "CUSTOMER"))).toBe("ADMIN_ACCOUNT");
  });
});

describe("customerStats", () => {
  it("counts spending only for delivered orders, minus refunds", () => {
    expect(
      customerStats([
        { status: "DELIVERED", total: 5000, refunded: 0 },
        { status: "PARTIALLY_RETURNED", total: 8000, refunded: 3000 },
        { status: "SHIPPED", total: 9000, refunded: 0 },
        { status: "REFUSED", total: 1000, refunded: 0 },
        { status: "CANCELLED", total: 1000, refunded: 0 },
      ]),
    ).toEqual({ orderCount: 5, spent: 10_000, refusedCount: 1, cancelledCount: 1 });
  });
});
