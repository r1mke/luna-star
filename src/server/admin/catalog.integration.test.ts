/**
 * Catalog administration against real PostgreSQL: stock deltas, in-use
 * protection, unique slugs, publishing rules and permissions.
 */
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/server/db";
import { nextOrderNumber } from "@/server/orders/order-number";
import { OutOfStockError, reserveStock } from "@/server/stock";
import { createVariantFixture, orderData, truncateAll } from "@/server/testing/db-helpers";
import { LIMITS } from "@/shared/limits";
import { bundleFormSchema, discountFormSchema } from "@/shared/schemas/discount-admin";
import { categoryFormSchema } from "@/shared/schemas/category-admin";
import { sectionFormSchema } from "@/shared/schemas/homepage-admin";
import { productFormSchema } from "@/shared/schemas/product-admin";

import { createBannedWord } from "./banned-words";
import { createBundle, deleteBundle } from "./bundles";
import { createCategory, deleteCategory, updateCategory } from "./categories";
import {
  createColor,
  createSizeSystem,
  deleteColor,
  deleteSize,
  deleteSizeSystem,
} from "./categories-attributes";
import { describeError } from "./catalog-action";
import { createDiscount, deleteDiscount, previewDiscount } from "./discounts";
import { createSection, moveSection, previewHomepage, updateSection } from "./homepage";
import {
  createProduct,
  deleteProduct,
  findPublishedWithBannedWords,
  setProductStatus,
  updateProduct,
} from "./products";
import { updateImageAlt } from "./products-images";
import {
  addProductColor,
  applyStockChanges,
  removeProductColor,
  removeVariant,
} from "./products-variants";

const guard = vi.hoisted(() => ({ requireAdmin: vi.fn() }));
vi.mock("@/server/auth/guards", () => guard);
vi.mock("next/cache", () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
  refresh: vi.fn(),
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
}));

beforeEach(async () => {
  await truncateAll(db);
  guard.requireAdmin.mockReset();
});
afterAll(() => db.$disconnect());

/** The message an admin would see; fails when the operation succeeds or crashes. */
async function refusal(operation: Promise<unknown>): Promise<string> {
  try {
    await operation;
  } catch (error) {
    const known = describeError(error);
    if (known) return known.message;
    throw error;
  }
  throw new Error("Expected the operation to be refused");
}

type Fixture = Awaited<ReturnType<typeof createVariantFixture>>;

const productInput = (f: Fixture, over: Record<string, unknown> = {}) =>
  productFormSchema.parse({
    name: "Pamučna haljina",
    slug: "",
    description: "",
    categoryId: f.category.id,
    sizeSystemId: f.system.id,
    price: "39,90",
    isFeatured: false,
    isNew: false,
    composition: "",
    careInstructions: "",
    seoTitle: "",
    seoDescription: "",
    ...over,
  });

/** A fixture whose colour is also linked to the product, as the admin does it. */
async function linkedFixture(stock: number) {
  const f = await createVariantFixture(db, { stock });
  await db.productColor.create({ data: { productId: f.product.id, colorId: f.color.id } });
  return f;
}

async function orderVariant(f: Fixture, quantity = 1, bundleId?: string) {
  await db.order.create({
    data: {
      ...orderData(await db.$transaction((tx) => nextOrderNumber(tx))),
      items: {
        create: {
          productId: f.product.id,
          variantId: f.variant.id,
          bundleId,
          productName: "Test majica",
          sku: f.variant.sku,
          sizeLabel: "M",
          colorName: "Crna",
          quantity,
          unitPrice: 2990,
          finalUnitPrice: 2990,
        },
      },
    },
  });
}

const actor = async () =>
  (await db.user.create({ data: { email: `${Math.random()}@example.com`, role: "STAFF" } })).id;

describe("stock deltas", () => {
  it("keeps pieces sold while the admin was editing", async () => {
    const f = await linkedFixture(10);
    const user = await actor();
    // The admin saw 10 and typed 15 (+5); meanwhile an order took 4.
    await db.$transaction((tx) => reserveStock(tx, [{ variantId: f.variant.id, quantity: 4 }]));
    const stock = await applyStockChanges(
      {
        productId: f.product.id,
        note: "isporuka",
        changes: [{ variantId: f.variant.id, delta: 5 }],
      },
      user,
    );
    expect(stock[f.variant.id]).toBe(11);
    const ledger = await db.stockMovement.findMany({ where: { variantId: f.variant.id } });
    expect(ledger.reduce((sum, m) => sum + m.delta, 0)).toBe(1);
    expect(ledger.find((m) => m.delta === 5)).toMatchObject({ note: "isporuka" });
  });

  it("never loses an update or oversells with truly concurrent orders", async () => {
    const f = await linkedFixture(5);
    const user = await actor();
    const orders = Array.from({ length: 12 }, () =>
      db
        .$transaction((tx) => reserveStock(tx, [{ variantId: f.variant.id, quantity: 1 }]))
        .then(() => 1)
        .catch((e: unknown) => {
          if (e instanceof OutOfStockError) return 0;
          throw e;
        }),
    );
    const edits = Array.from({ length: 3 }, () =>
      applyStockChanges(
        { productId: f.product.id, note: null, changes: [{ variantId: f.variant.id, delta: 2 }] },
        user,
      ),
    );
    const [sold] = await Promise.all([Promise.all(orders), Promise.all(edits)]);
    const total = sold.reduce<number>((a, b) => a + b, 0);
    const { stock } = await db.variant.findUniqueOrThrow({ where: { id: f.variant.id } });
    expect(stock).toBe(5 + 6 - total);
    expect(stock).toBeGreaterThanOrEqual(0);
  });

  it("refuses a decrease that no longer fits and saves nothing", async () => {
    const f = await linkedFixture(3);
    const size = await db.size.create({ data: { systemId: f.system.id, label: "L", position: 1 } });
    const other = await db.variant.create({
      data: {
        productId: f.product.id,
        colorId: f.color.id,
        sizeId: size.id,
        sku: "DRUGI",
        stock: 1,
      },
    });
    await db.$transaction((tx) => reserveStock(tx, [{ variantId: f.variant.id, quantity: 2 }]));
    const message = await refusal(
      applyStockChanges(
        {
          productId: f.product.id,
          note: null,
          changes: [
            { variantId: other.id, delta: 4 },
            { variantId: f.variant.id, delta: -3 },
          ],
        },
        await actor(),
      ),
    );
    expect(message).toContain("Zaliha se u međuvremenu smanjila");
    expect((await db.variant.findUniqueOrThrow({ where: { id: other.id } })).stock).toBe(1);
    expect((await db.variant.findUniqueOrThrow({ where: { id: f.variant.id } })).stock).toBe(1);
  });

  it("explains the upper limit and rejects variants of another product", async () => {
    const f = await linkedFixture(LIMITS.STOCK_MAX);
    const g = await linkedFixture(1);
    const user = await actor();
    const change = (productId: string, variantId: string) =>
      applyStockChanges({ productId, note: null, changes: [{ variantId, delta: 1 }] }, user);
    expect(await refusal(change(f.product.id, f.variant.id))).toContain("najviše");
    expect(await refusal(change(f.product.id, g.variant.id))).toContain("više ne postoje");
  });
});

describe("in-use protection", () => {
  it("keeps variants, colours and products that were ordered", async () => {
    const f = await linkedFixture(3);
    await orderVariant(f);
    expect(await refusal(removeVariant(f.variant.id))).toContain("bilo narudžbi");
    expect(await refusal(removeProductColor(f.product.id, f.color.id))).toContain("bilo narudžbi");
    expect(await refusal(deleteProduct(f.product.id))).toMatch(/arhiviraj/i);
    expect(await db.variant.count()).toBe(1);
    await setProductStatus(f.product.id, "ARCHIVED");
    expect((await db.product.findFirstOrThrow()).status).toBe("ARCHIVED");
  });

  it("deletes a product that was never ordered, with its manual stock ledger", async () => {
    const f = await linkedFixture(3);
    await applyStockChanges(
      { productId: f.product.id, note: null, changes: [{ variantId: f.variant.id, delta: 2 }] },
      await actor(),
    );
    await deleteProduct(f.product.id);
    expect(await db.product.count()).toBe(0);
    expect(await db.stockMovement.count()).toBe(0);
  });

  it("keeps sizes, size systems, colours and categories in use", async () => {
    const f = await linkedFixture(1);
    expect(await refusal(deleteSize(f.size.id))).toContain("ne može se obrisati");
    expect(await refusal(deleteSizeSystem(f.system.id))).toContain("u upotrebi");
    expect(await refusal(deleteColor(f.color.id))).toContain("ne može se obrisati");
    expect(await refusal(deleteCategory(f.category.id))).toMatch(/proizvod/i);
    const parent = await createCategory(categoryInput({ name: "Roditelj" }));
    await createCategory(categoryInput({ name: "Dijete", parentId: parent.id }));
    expect(await refusal(deleteCategory(parent.id))).toMatch(/podkategorij/i);
  });

  it("maps a foreign key race to an understandable message", async () => {
    const f = await linkedFixture(1);
    expect(await refusal(db.size.delete({ where: { id: f.size.id } }))).toContain("u upotrebi");
  });

  it("keeps discounts linked to a homepage banner and bundles that were sold", async () => {
    const f = await linkedFixture(3);
    const g = await linkedFixture(3);
    const discount = await createDiscount(discountInput());
    await createSection(
      sectionFormSchema.parse({
        ...section,
        type: "PROMO_BANNER",
        discountId: discount.id,
        config: { text: "Akcija" },
      }),
    );
    expect(await refusal(deleteDiscount(discount.id))).toContain("banerom");

    const bundle = await createBundle(bundleInput([f, g], "50"));
    await orderVariant(f, 1, bundle.id);
    expect(await refusal(deleteBundle(bundle.id))).toContain("narudžbama");
  });
});

const categoryInput = (over: Record<string, unknown> = {}) =>
  categoryFormSchema.parse({
    name: "Kategorija",
    slug: "",
    parentId: "",
    description: "",
    seoTitle: "",
    seoDescription: "",
    imageUrl: "",
    isVisible: true,
    exchangeable: true,
    sizeSystemId: "",
    ...over,
  });

const discountInput = (over: Record<string, unknown> = {}) =>
  discountFormSchema.parse({
    label: "Popust",
    kind: "CAMPAIGN",
    valueType: "PERCENT",
    value: "20",
    scope: "ALL",
    categoryIds: [],
    productIds: [],
    startsAt: "",
    endsAt: "",
    weekdays: [],
    active: true,
    ...over,
  });

const bundleInput = (fixtures: Fixture[], price: string) =>
  bundleFormSchema.parse({
    name: "Komplet",
    slug: "",
    description: "",
    price,
    imageUrl: "",
    active: true,
    startsAt: "",
    endsAt: "",
    items: fixtures.map((f) => ({ productId: f.product.id, quantity: 1 })),
  });

const section = { title: "", enabled: true, startsAt: "", endsAt: "", discountId: "" };

describe("slugs and names", () => {
  it("numbers generated slugs and refuses a taken one", async () => {
    const f = await createVariantFixture(db, { stock: 0 });
    const first = await createProduct(productInput(f));
    const second = await createProduct(productInput(f));
    expect(first.slug).toBe("pamucna-haljina");
    expect(second.slug).toBe("pamucna-haljina-2");
    expect(await refusal(createProduct(productInput(f, { slug: first.slug })))).toMatch(/adres/i);
    expect(await refusal(updateProduct(second.id, productInput(f, { slug: first.slug })))).toMatch(
      /adres/i,
    );
    // Its own slug is not a conflict.
    await updateProduct(second.id, productInput(f, { slug: second.slug }));
  });

  it("answers a simultaneous duplicate without a crash", async () => {
    const f = await createVariantFixture(db, { stock: 0 });
    const results = await Promise.allSettled(
      Array.from({ length: 4 }, () => createProduct(productInput(f, { slug: "isti" }))),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    for (const r of results) {
      if (r.status === "rejected") expect(describeError(r.reason)).not.toBeNull();
    }
  });

  it("generates unique SKUs for equal product names", async () => {
    const f = await createVariantFixture(db, { stock: 0 });
    for (let i = 0; i < 2; i++) {
      const product = await createProduct(productInput(f));
      await addProductColor(product.id, f.color.id);
    }
    const skus = (await db.variant.findMany({ select: { sku: true } })).map((v) => v.sku);
    expect(skus).toHaveLength(3);
    expect(new Set(skus).size).toBe(3);
  });

  it("refuses names that differ only by case or diacritics", async () => {
    await createColor({ name: "Bež", hex: "#F5F5DC" });
    expect(await refusal(createColor({ name: "bez", hex: "#F5F5DC" }))).toContain("Bež");
    await createSizeSystem("Cipele");
    expect(await refusal(createSizeSystem("CIPELE"))).toContain("već postoji");
  });

  it("prevents category cycles and keeps homepage references after a slug change", async () => {
    const a = await createCategory(categoryInput({ name: "A", slug: "a" }));
    const b = await createCategory(categoryInput({ name: "B", slug: "b", parentId: a.id }));
    await refusal(updateCategory(a.id, categoryInput({ name: "A", slug: "a", parentId: b.id })));
    const saved = await createSection(
      sectionFormSchema.parse({ ...section, type: "CATEGORIES", config: { categorySlugs: ["b"] } }),
    );
    await updateCategory(b.id, categoryInput({ name: "B", slug: "novo-b", parentId: a.id }));
    const { config } = await db.homepageSection.findUniqueOrThrow({ where: { id: saved.id } });
    expect(config).toEqual({ categorySlugs: ["novo-b"] });
  });
});

describe("publishing", () => {
  it("refuses banned words in the name, description, SEO texts and photo descriptions", async () => {
    await createBannedWord("zara");
    const f = await createVariantFixture(db, { stock: 0 });
    for (const field of ["name", "description", "seoTitle", "seoDescription"]) {
      const p = await createProduct(productInput(f, { [field]: "Haljina ZARA" }));
      expect(await refusal(setProductStatus(p.id, "PUBLISHED"))).toContain("zara");
      expect((await db.product.findUniqueOrThrow({ where: { id: p.id } })).status).toBe("DRAFT");
    }
    // Already published: neither the text nor a photo description may introduce one.
    const clean = await createProduct(productInput(f));
    const image = await db.productImage.create({
      data: { productId: clean.id, url: "/x.webp", alt: "", position: 0, width: 1, height: 1 },
    });
    expect(await refusal(setProductStatus(clean.id, "PUBLISHED"))).toContain("bar jednu boju");
    await addProductColor(clean.id, f.color.id);
    await setProductStatus(clean.id, "PUBLISHED");
    expect(await refusal(updateProduct(clean.id, productInput(f, { name: "Zara top" })))).toContain(
      "zara",
    );
    expect(await refusal(updateImageAlt(image.id, "Zara"))).toContain("zara");
    expect((await db.product.findUniqueOrThrow({ where: { id: clean.id } })).name).toBe(
      "Pamučna haljina",
    );
  });

  it("lists published products after a word is added", async () => {
    const f = await createVariantFixture(db, { stock: 0 });
    await createBannedWord("majica");
    expect(await findPublishedWithBannedWords()).toMatchObject([{ id: f.product.id }]);
  });
});

describe("discounts, bundles and homepage", () => {
  it("previews the prices of an unsaved discount", async () => {
    const f = await createVariantFixture(db, { stock: 1, basePrice: 4000 });
    const preview = await previewDiscount(
      null,
      discountInput({ scope: "CATEGORIES", categoryIds: [f.category.id] }),
      new Date(),
    );
    expect(preview).toMatchObject({ total: 1, rows: [{ price: 4000, discounted: 3200 }] });
    expect(await db.discount.count()).toBe(0);
  });

  it("checks the bundle price against database prices", async () => {
    const f = await createVariantFixture(db, { stock: 1, basePrice: 3000 });
    const g = await createVariantFixture(db, { stock: 1, basePrice: 2000 });
    expect(await refusal(createBundle(bundleInput([f, g], "50")))).toContain("50,00 KM");
    await createBundle(bundleInput([f, g], "49,99"));
  });

  it("orders sections, keeps their type and validates references", async () => {
    const bar = (text: string) =>
      sectionFormSchema.parse({ ...section, type: "PROMO_BAR", config: { messages: [text] } });
    const a = await createSection(bar("A"));
    const b = await createSection(bar("B"));
    await moveSection(b.id, "up");
    const order = await db.homepageSection.findMany({ orderBy: { position: "asc" } });
    expect(order.map((s) => s.id)).toEqual([b.id, a.id]);
    const grid = (config: object) =>
      sectionFormSchema.parse({ ...section, type: "PRODUCT_GRID", config });
    await refusal(updateSection(a.id, grid({ source: "new" })));
    expect(
      await refusal(createSection(grid({ source: "category", categorySlug: "nema" }))),
    ).toContain("nema");
  });

  it("previews drafts and hidden sections without saving anything", async () => {
    const hidden = sectionFormSchema.parse({
      ...section,
      enabled: false,
      type: "PROMO_BANNER",
      title: "Skriveno",
      config: { text: "Tekst" },
    });
    const { id } = await createSection(hidden);
    const now = new Date();
    expect((await previewHomepage({ includeHidden: false }, now)).sections).toHaveLength(0);
    expect((await previewHomepage({ includeHidden: true }, now)).sections).toHaveLength(1);
    const draft = await previewHomepage(
      { includeHidden: false, draft: { id, section: { ...hidden, title: "Nacrt" } } },
      now,
    );
    expect(draft.sections).toMatchObject([{ title: "Nacrt" }]);
    const saved = await db.homepageSection.findUniqueOrThrow({ where: { id } });
    expect(saved).toMatchObject({ title: "Skriveno", enabled: false });
  });
});

describe("permissions", () => {
  it("every action asks for an admin before doing anything", async () => {
    const f = await linkedFixture(1);
    guard.requireAdmin.mockRejectedValue(new Error("NOT_ADMIN"));
    const modules = await Promise.all([
      import("@/app/admin/(panel)/proizvodi/actions"),
      import("@/app/admin/(panel)/kategorije/actions"),
      import("@/app/admin/(panel)/snizenja/actions"),
      import("@/app/admin/(panel)/kompleti/actions"),
      import("@/app/admin/(panel)/pocetna/actions"),
      import("@/app/admin/(panel)/zabranjene-rijeci/actions"),
    ]);
    const actions = modules.flatMap((m) => Object.entries(m));
    expect(actions.length).toBeGreaterThan(40);
    for (const [name, action] of actions) {
      const input = { id: f.product.id, status: "ARCHIVED", word: "x", name: "x" };
      await expect(action(input), name).rejects.toThrow("NOT_ADMIN");
    }
    const { POST } = await import("@/app/admin/(panel)/proizvodi/upload/route");
    await expect(POST(new Request("http://localhost/", { method: "POST" }))).rejects.toThrow(
      "NOT_ADMIN",
    );
    expect((await db.product.findFirstOrThrow()).status).toBe("PUBLISHED");
    expect(await db.bannedWord.count()).toBe(0);
  });

  it("the upload route refuses cross-site requests", async () => {
    guard.requireAdmin.mockResolvedValue({ id: "x", role: "STAFF" });
    const { POST } = await import("@/app/admin/(panel)/proizvodi/upload/route");
    const response = await POST(
      new Request("http://localhost/", {
        method: "POST",
        headers: { "sec-fetch-site": "cross-site" },
      }),
    );
    expect(response.status).toBe(403);
  });
});
