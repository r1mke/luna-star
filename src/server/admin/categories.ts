import "server-only";

import { wouldCreateCycle } from "@/domain/category-rules";
import { moveItem, type MoveDirection } from "@/domain/ordering";
import { slugify } from "@/domain/slug";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { claimSlug, recordSlugChange } from "@/server/seo/slug-redirects";
import type { Tx } from "@/server/stock";
import { LIMITS } from "@/shared/limits";
import type { CategoryFormData } from "@/shared/schemas/category-admin";
import { renameCategorySlug } from "@/shared/schemas/homepage-admin";

import { CatalogError } from "./catalog-action";
import { removeUnusedImages } from "./products-images";
import { resolveSlug } from "./products";

export const CATEGORY_MESSAGES = {
  missing: "Kategorija više ne postoji.",
  parentMissing: "Nadređena kategorija više ne postoji.",
  cycle: "Kategorija ne može biti podređena samoj sebi ni svojoj podkategoriji.",
  hasChildren: "Kategorija ima podkategorije. Prvo ih premjestite ili obrišite.",
  hasProducts: (n: number) =>
    `Kategorija ima proizvode (${n}). Premjestite ih u drugu kategoriju ili sakrijte kategoriju.`,
  inDiscount: (labels: string[]) =>
    `Kategorija je dio sniženja: ${labels.join(", ")}. Prvo je uklonite iz sniženja.`,
} as const;

/** One tree edit at a time: two concurrent moves could otherwise close a cycle. */
async function lockTree(tx: Tx): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('mavistar.categories'))`;
}

const takenSlugs = (tx: Tx, exceptId?: string) => async (base: string) =>
  (
    await tx.category.findMany({
      where: { slug: { startsWith: base.slice(0, LIMITS.SLUG_MAX - 6) }, id: { not: exceptId } },
      select: { slug: true },
    })
  ).map((c) => c.slug);

/** Generated slugs carry the parent's slug: Žene → Haljine = "zene-haljine". */
async function parentInfo(tx: Tx, parentId: string | null, name: string) {
  if (parentId === null) return { slugSource: name };
  const parent = await tx.category.findUnique({
    where: { id: parentId },
    select: { slug: true },
  });
  if (!parent) throw new CatalogError(CATEGORY_MESSAGES.parentMissing, "parentId");
  return { slugSource: `${parent.slug} ${slugify(name)}` };
}

const nextPosition = async (tx: Tx, parentId: string | null) =>
  ((await tx.category.aggregate({ where: { parentId }, _max: { position: true } }))._max.position ??
    -1) + 1;

export async function createCategory(data: CategoryFormData): Promise<{ id: string }> {
  return db.$transaction(async (tx) => {
    await lockTree(tx);
    const { slugSource } = await parentInfo(tx, data.parentId, data.name);
    const slug = await resolveSlug(data.slug, slugSource, "kategorija", takenSlugs(tx));
    await claimSlug(tx, "CATEGORY", slug);
    return tx.category.create({
      data: { ...data, slug, position: await nextPosition(tx, data.parentId) },
      select: { id: true },
    });
  });
}

export async function updateCategory(
  id: string,
  data: CategoryFormData,
): Promise<{ slug: string }> {
  const { slug, oldImage } = await db.$transaction(async (tx) => {
    await lockTree(tx);
    const current = await tx.category.findUnique({
      where: { id },
      select: { slug: true, parentId: true, imageUrl: true },
    });
    if (!current) throw new CatalogError(CATEGORY_MESSAGES.missing);
    const links = await tx.category.findMany({ select: { id: true, parentId: true } });
    if (wouldCreateCycle(links, id, data.parentId)) {
      throw new CatalogError(CATEGORY_MESSAGES.cycle, "parentId");
    }
    const { slugSource } = await parentInfo(tx, data.parentId, data.name);
    const slug = await resolveSlug(data.slug, slugSource, "kategorija", takenSlugs(tx, id));
    const moved = current.parentId !== data.parentId;
    await tx.category.update({
      where: { id },
      data: {
        ...data,
        slug,
        ...(moved && { position: await nextPosition(tx, data.parentId) }),
      },
    });
    if (slug !== current.slug) {
      await renameInHomepage(tx, current.slug, slug);
      await recordSlugChange(tx, { kind: "CATEGORY", id, from: current.slug, to: slug });
    }
    return { slug, oldImage: current.imageUrl };
  });
  if (oldImage && oldImage !== data.imageUrl) await removeUnusedImages([oldImage]);
  return { slug };
}

/** Homepage sections reference categories by slug; keep them pointing at the same category. */
async function renameInHomepage(tx: Tx, from: string, to: string): Promise<void> {
  const sections = await tx.homepageSection.findMany({ select: { id: true, config: true } });
  for (const { id, config } of sections) {
    const renamed = renameCategorySlug(config, from, to);
    if (renamed !== config) {
      await tx.homepageSection.update({
        where: { id },
        data: { config: renamed as Prisma.InputJsonObject },
      });
    }
  }
}

/** Swaps the category with its neighbour under the same parent. */
export async function moveCategory(id: string, direction: MoveDirection): Promise<void> {
  await db.$transaction(async (tx) => {
    await lockTree(tx);
    const category = await tx.category.findUnique({ where: { id }, select: { parentId: true } });
    if (!category) throw new CatalogError(CATEGORY_MESSAGES.missing);
    const siblings = await tx.category.findMany({
      where: { parentId: category.parentId },
      select: { id: true, position: true, name: true },
    });
    const ids = siblings
      .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name, "bs"))
      .map((c) => c.id);
    for (const [position, sibling] of (moveItem(ids, id, direction) ?? []).entries()) {
      await tx.category.update({ where: { id: sibling }, data: { position } });
    }
  });
}

export async function deleteCategory(id: string): Promise<void> {
  const image = await db.$transaction(async (tx) => {
    await lockTree(tx);
    const category = await tx.category.findUnique({
      where: { id },
      select: {
        imageUrl: true,
        _count: { select: { children: true, products: true } },
        discounts: { select: { discount: { select: { label: true } } } },
      },
    });
    if (!category) throw new CatalogError(CATEGORY_MESSAGES.missing);
    if (category._count.children > 0) throw new CatalogError(CATEGORY_MESSAGES.hasChildren);
    if (category._count.products > 0) {
      throw new CatalogError(CATEGORY_MESSAGES.hasProducts(category._count.products));
    }
    if (category.discounts.length > 0) {
      throw new CatalogError(
        CATEGORY_MESSAGES.inDiscount(category.discounts.map((d) => d.discount.label)),
      );
    }
    await tx.category.delete({ where: { id } });
    return category.imageUrl;
  });
  if (image) await removeUnusedImages([image]);
}

export async function listAdminCategories() {
  const rows = await db.category.findMany({
    select: {
      id: true,
      parentId: true,
      name: true,
      slug: true,
      position: true,
      isVisible: true,
      exchangeable: true,
      sizeSystem: { select: { name: true } },
      _count: { select: { products: true } },
    },
  });
  return rows.map(({ sizeSystem, _count, ...row }) => ({
    ...row,
    sizeSystemName: sizeSystem?.name ?? null,
    productCount: _count.products,
  }));
}
export type AdminCategory = Awaited<ReturnType<typeof listAdminCategories>>[number];

export async function getAdminCategory(id: string) {
  return db.category.findUnique({
    where: { id },
    select: {
      id: true,
      parentId: true,
      name: true,
      slug: true,
      description: true,
      seoTitle: true,
      seoDescription: true,
      imageUrl: true,
      isVisible: true,
      exchangeable: true,
      sizeSystemId: true,
    },
  });
}
