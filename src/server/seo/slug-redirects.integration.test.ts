/** Old addresses after a rename, against a real PostgreSQL. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { createVariantFixture, isDatabaseReachable, truncateAll } from "../testing/db-helpers";

const reachable = await isDatabaseReachable();

describe.skipIf(!reachable)("slug redirects", () => {
  let db: typeof import("../db").db;
  let mod: typeof import("./slug-redirects");
  beforeAll(async () => {
    ({ db } = await import("../db"));
    mod = await import("./slug-redirects");
  });
  beforeEach(() => truncateAll(db));
  afterAll(() => truncateAll(db));

  /** Renames like the admin service does: the row and its redirect in one transaction. */
  const rename = (id: string, from: string, to: string) =>
    db.$transaction(async (tx) => {
      await tx.product.update({ where: { id }, data: { slug: to } });
      await mod.recordSlugChange(tx, { kind: "PRODUCT", id, from, to });
    });

  it("every former address leads straight to the current one, also after renaming back", async () => {
    const { product } = await createVariantFixture(db, { stock: 1 });
    const first = product.slug;
    expect(await mod.lookupSlug("PRODUCT", first)).toEqual({ status: "live" });
    await rename(product.id, first, "drugi");
    await rename(product.id, "drugi", "treci");
    for (const old of [first, "drugi"]) {
      expect(await mod.lookupSlug("PRODUCT", old)).toEqual({ status: "moved", slug: "treci" });
    }
    await rename(product.id, "treci", first);
    expect(await mod.lookupSlug("PRODUCT", first)).toEqual({ status: "live" });
    expect(await mod.lookupSlug("PRODUCT", "treci")).toEqual({ status: "moved", slug: first });
    expect(await db.slugRedirect.count({ where: { slug: first } })).toBe(0);
  });

  it("unknown, unpublished and deleted products are gone; kinds are separate", async () => {
    const { product, variant } = await createVariantFixture(db, { stock: 1 });
    await rename(product.id, product.slug, "novi");
    expect(await mod.lookupSlug("PRODUCT", "nepoznat")).toEqual({ status: "gone" });
    expect(await mod.lookupSlug("CATEGORY", product.slug)).toEqual({ status: "gone" });
    await db.product.update({ where: { id: product.id }, data: { status: "ARCHIVED" } });
    expect(await mod.lookupSlug("PRODUCT", product.slug)).toEqual({ status: "gone" });
    expect(await mod.lookupSlug("PRODUCT", "novi")).toEqual({ status: "gone" });
    await db.variant.delete({ where: { id: variant.id } });
    await db.product.delete({ where: { id: product.id } });
    expect(await db.slugRedirect.count()).toBe(0);
  });

  it("categories: renamed ones move, hidden ones are gone", async () => {
    const { category } = await createVariantFixture(db, { stock: 1 });
    const { updateCategory } = await import("../admin/categories");
    const data = {
      name: "Test",
      slug: "nova-kategorija",
      parentId: null,
      description: null,
      seoTitle: null,
      seoDescription: null,
      imageUrl: null,
      isVisible: true,
      exchangeable: true,
      sizeSystemId: null,
    };
    await updateCategory(category.id, data);
    expect(await mod.lookupSlug("CATEGORY", category.slug)).toEqual({
      status: "moved",
      slug: "nova-kategorija",
    });
    await updateCategory(category.id, { ...data, isVisible: false });
    expect(await mod.lookupSlug("CATEGORY", category.slug)).toEqual({ status: "gone" });
  });

  it("the database refuses a redirect without the matching target", async () => {
    await expect(db.slugRedirect.create({ data: { kind: "PRODUCT", slug: "x" } })).rejects.toThrow(
      /SlugRedirect_target_check/,
    );
  });
});
