/** Which event sends which e-mail, against a real PostgreSQL and the in-memory outbox. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { ExchangeType, OrderStatus } from "@/domain/types";

import { createOrder, createTwoSizes, createUser } from "./orders/admin-test-fixtures";
import { isDatabaseReachable, truncateAll } from "./testing/db-helpers";

const reachable = await isDatabaseReachable();
const CUSTOMER = "amra@example.com";
const STAFF = "butik@example.com";

describe.skipIf(!reachable)("e-mail notifications", () => {
  let db: typeof import("./db").db;
  let orders: typeof import("./orders/admin-status");
  let exchanges: typeof import("./exchanges/admin");
  let notifications: typeof import("./notifications");
  let templates: typeof import("./admin/email-templates");
  let outbox: typeof import("./email/send").testOutbox;
  let actor: { id: string };

  beforeAll(async () => {
    ({ db } = await import("./db"));
    orders = await import("./orders/admin-status");
    exchanges = await import("./exchanges/admin");
    notifications = await import("./notifications");
    templates = await import("./admin/email-templates");
    ({ testOutbox: outbox } = await import("./email/send"));
  });
  beforeEach(async () => {
    await truncateAll(db);
    outbox.clear();
    actor = await createUser(db, "STAFF");
    await db.setting.createMany({
      data: [
        { key: "notifications.admin_email", value: STAFF },
        { key: "shipping.tracking_url", value: "https://kurir.example/?b={{trackingNumber}}" },
      ],
    });
  });
  afterAll(async () => {
    await truncateAll(db);
  });

  const sent = () => outbox.all().map((m) => [m.to, m.templateKey]);

  async function order(status: OrderStatus = "NEW", userId?: string) {
    const fixture = await createTwoSizes(db, 5, 5);
    const created = await createOrder(db, {
      status,
      userId,
      lines: [{ variantId: fixture.variantM.id, productId: fixture.product.id, quantity: 2 }],
    });
    return { ...fixture, order: created };
  }
  const move = (
    orderId: string,
    from: OrderStatus,
    to: OrderStatus,
    extra: { reason?: string; courierName?: string; trackingNumber?: string } = {},
  ) =>
    orders.changeOrderStatus(
      { orderId, from, to, reason: null, courierName: null, trackingNumber: null, ...extra },
      actor,
    );

  it("a new order: receipt for the customer, alert for the shop, both in the log", async () => {
    const { order: o } = await order();
    await notifications.onOrderPlaced({ orderId: o.id });
    expect(sent().sort()).toEqual([
      [CUSTOMER, "order.created"],
      [STAFF, "order.created.admin"],
    ]);
    const [receipt] = outbox.to(CUSTOMER);
    expect(receipt!.text).toContain("2 × Test majica (Crna, M) – 50,00 KM");
    expect(receipt!.text).toContain("Ukupno za plaćanje pouzećem: 60,00 KM");
    expect(receipt!.text).not.toContain("/admin/");
    expect(outbox.to(STAFF)[0]!.text).toContain(`/admin/narudzbe/${o.id}`);
    expect(await db.emailLog.count({ where: { orderId: o.id, status: "SENT" } })).toBe(2);
  });

  it("no staff address: only the customer gets an e-mail", async () => {
    await db.setting.update({ where: { key: "notifications.admin_email" }, data: { value: "" } });
    await notifications.onOrderPlaced({ orderId: (await order()).order.id });
    expect(sent()).toEqual([[CUSTOMER, "order.created"]]);
  });

  it("each order status change sends exactly one e-mail, packing none", async () => {
    const { id } = (await order()).order;
    await move(id, "NEW", "CONFIRMED");
    await move(id, "CONFIRMED", "PACKED");
    await move(id, "PACKED", "SHIPPED", { courierName: "EuroExpress", trackingNumber: "A 1" });
    await move(id, "SHIPPED", "DELIVERED");
    expect(sent()).toEqual([
      [CUSTOMER, "order.confirmed"],
      [CUSTOMER, "order.shipped"],
      [CUSTOMER, "order.delivered"],
    ]);
    expect(outbox.all()[1]!.text).toContain("https://kurir.example/?b=A%201");
    // Guest: the info page, because the portal needs an account.
    expect(outbox.all()[2]!.text).toMatch(/\/zamjena-i-povrat$/m);
  });

  it("two concurrent changes still send one e-mail; a refused change none", async () => {
    const { id } = (await order()).order;
    await Promise.all([move(id, "NEW", "CONFIRMED"), move(id, "NEW", "CONFIRMED")]);
    await move(id, "NEW", "CONFIRMED");
    expect(sent()).toEqual([[CUSTOMER, "order.confirmed"]]);
  });

  it("cancellation carries the reason; HTML in customer data is escaped", async () => {
    const { id } = (await order()).order;
    await db.order.update({ where: { id }, data: { fullName: "<script>x</script>" } });
    await move(id, "NEW", "CANCELLED", { reason: "Nema <b>na stanju</b>" });
    const [mail] = outbox.to(CUSTOMER);
    expect(mail!.templateKey).toBe("order.cancelled");
    expect(mail!.html).toContain("&lt;script&gt;");
    expect(mail!.html).toContain("Nema &lt;b&gt;na stanju&lt;/b&gt;");
    expect(mail!.html).not.toMatch(/<script|<b>/);
  });

  describe("exchange and return requests", () => {
    async function request(type: ExchangeType) {
      const user = await createUser(db);
      const f = await order("DELIVERED", user.id);
      const created = await db.exchangeRequest.create({
        data: {
          orderId: f.order.id,
          userId: user.id,
          type,
          reason: "WRONG_SIZE",
          items: {
            create: {
              orderItemId: f.order.items[0]!.id,
              quantity: 1,
              newVariantId: type === "EXCHANGE" ? f.variantL.id : null,
            },
          },
        },
        include: { items: true },
      });
      return { requestId: created.id, itemId: created.items[0]!.id };
    }
    const receive = ({ requestId, itemId }: { requestId: string; itemId: string }) =>
      exchanges.receiveExchangeItems(
        { requestId, items: [{ itemId, condition: "RESTOCK" }] },
        actor,
      );
    const approve = (requestId: string, now?: Date) =>
      exchanges.decideExchange(
        { requestId, decision: "APPROVE", message: null, replacements: [] },
        actor,
        now,
      );

    it("exchange: received → approved with the deadline → shipped", async () => {
      const r = await request("EXCHANGE");
      await notifications.onExchangeRequested(r);
      await approve(r.requestId, new Date("2026-12-21T12:00:00Z"));
      await receive(r);
      await exchanges.shipReplacement({ requestId: r.requestId, trackingNumber: "N1" }, actor);
      await exchanges.completeExchange({ requestId: r.requestId }, actor);
      expect(sent().sort()).toEqual([
        [CUSTOMER, "exchange.approved"],
        [CUSTOMER, "exchange.received"],
        [CUSTOMER, "exchange.shipped"],
        [STAFF, "exchange.received.admin"],
      ]);
      const approved = outbox.all().find((m) => m.templateKey === "exchange.approved")!;
      expect(approved.text).toContain("čuvamo za vas do 04.01.2027.");
      expect(approved.text).toContain(`/moj-nalog/zahtjevi/${r.requestId}`);
      expect(outbox.to(CUSTOMER).at(-1)!.text).toContain("https://kurir.example/?b=N1");
      expect(await db.emailLog.count({ where: { exchangeRequestId: r.requestId } })).toBe(4);
    });

    it("return: no reservation in the approval, then the refund", async () => {
      const r = await request("RETURN");
      await approve(r.requestId);
      await receive(r);
      await exchanges.refundReturn(
        { requestId: r.requestId, refundMethod: "CASH_IN_STORE", includeShipping: false },
        actor,
      );
      expect(sent()).toEqual([
        [CUSTOMER, "exchange.approved"],
        [CUSTOMER, "exchange.refunded"],
      ]);
      expect(outbox.all()[0]!.text).not.toContain("čuvamo");
      expect(outbox.all()[1]!.text).toContain("25,00 KM (gotovina u butiku)");
    });

    it("rejection and expiry reach the customer", async () => {
      const rejected = await request("RETURN");
      await exchanges.decideExchange(
        {
          requestId: rejected.requestId,
          decision: "REJECT",
          message: "Etiketa je uklonjena",
          replacements: [],
        },
        actor,
      );
      expect(outbox.all().at(-1)).toMatchObject({ templateKey: "exchange.rejected" });
      expect(outbox.all().at(-1)!.text).toContain("Razlog: Etiketa je uklonjena");

      const late = await request("EXCHANGE");
      await approve(late.requestId, new Date("2026-12-01T12:00:00Z"));
      const { expireReservations } = await import("./exchanges/expire");
      await expireReservations(new Date("2026-12-21T03:00:00Z"));
      await expireReservations(new Date("2026-12-21T03:00:00Z"));
      expect(sent().filter(([, key]) => key === "exchange.expired")).toHaveLength(1);
    });
  });

  describe("texts edited by the shop", () => {
    const edit = (enabled: boolean, body = "Naš tekst za {{customerName}}") =>
      templates.saveEmailTemplate({
        key: "order.confirmed",
        subject: "Naš naslov",
        body,
        enabled,
      });
    const confirm = async () => move((await order()).order.id, "NEW", "CONFIRMED");
    const state = async () =>
      (await templates.listEmailTemplates()).find((t) => t.key === "order.confirmed");

    it("are used, can be switched off and reset", async () => {
      await edit(true);
      await confirm();
      expect(outbox.all()[0]).toMatchObject({
        subject: "Naš naslov",
        text: "Naš tekst za Amra Test",
      });
      await edit(false);
      await confirm();
      expect(outbox.all()).toHaveLength(1);

      await templates.resetEmailTemplate("order.confirmed");
      expect(await state()).toMatchObject({ customized: false, enabled: false });
    });

    it("old seeded rows follow the default text until edited", async () => {
      await db.emailTemplate.create({
        data: { key: "order.confirmed", name: "x", subject: "Stari", body: "Stari" },
      });
      await confirm();
      expect(outbox.all()[0]!.subject).toMatch(/^Narudžba MS-\d+ je potvrđena$/);
    });

    it("security e-mails stay on whatever the row says", async () => {
      await db.emailTemplate.create({
        data: { key: "account.password-reset", name: "x", subject: "x", body: "x", enabled: false },
      });
      const list = await templates.listEmailTemplates();
      expect(list.find((t) => t.key === "account.password-reset")).toMatchObject({ enabled: true });
    });

    it("test e-mail goes only to the signed-in owner and is rate-limited", async () => {
      const owner = { id: "vlasnik-test", email: "vlasnik@example.com" };
      expect(await templates.sendTestEmail("order.shipped", owner)).toBe("sent");
      expect(outbox.all()).toHaveLength(1);
      expect(outbox.all()[0]).toMatchObject({ to: owner.email });
      expect(outbox.all()[0]!.subject).toMatch(/^\[Test\] /);
      for (let i = 0; i < 9; i++) await templates.sendTestEmail("order.shipped", owner);
      expect(await templates.sendTestEmail("order.shipped", owner)).toBe("rate_limited");
    });
  });
});
