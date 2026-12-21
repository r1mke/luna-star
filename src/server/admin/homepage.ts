import "server-only";

import { flattenCategories } from "@/domain/category-rules";
import { discountPhase, periodPhase } from "@/domain/discount-admin";
import { moveItem, type MoveDirection } from "@/domain/ordering";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { resolveSections, type HomepageSection } from "@/server/homepage";
import { selectVisibleSections, type SectionRow } from "@/server/homepage-sections";
import { getPricingContext } from "@/server/pricing/context";
import type { Tx } from "@/server/stock";
import type { SectionFormData, SectionType } from "@/shared/schemas/homepage-admin";

import { CatalogError } from "./catalog-action";
import { removeUnusedImages } from "./products-images";

export const SECTION_MESSAGES = {
  missing: "Sekcija više ne postoji.",
  typeLocked: "Tip sekcije se ne može mijenjati.",
  category: (slugs: string[]) => `Kategorija ne postoji: ${slugs.join(", ")}`,
  product: "Neki odabrani proizvod više ne postoji.",
  discount: "Odabrano sniženje više ne postoji.",
} as const;

/** Order changes renumber every section, so only one runs at a time. */
async function lockSections(tx: Tx): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('mavistar.homepage'))`;
}

/** Categories, products and the discount a section refers to must exist. */
async function assertReferences(
  tx: Pick<Tx, "category" | "product" | "discount">,
  s: SectionFormData,
) {
  const slugs =
    s.type === "CATEGORIES"
      ? s.config.categorySlugs
      : s.type === "PRODUCT_GRID" && s.config.source === "category"
        ? [s.config.categorySlug]
        : [];
  if (slugs.length > 0) {
    const found = await tx.category.findMany({
      where: { slug: { in: slugs } },
      select: { slug: true },
    });
    const missing = slugs.filter((slug) => !found.some((c) => c.slug === slug));
    if (missing.length > 0) {
      const field = s.type === "CATEGORIES" ? "config.categorySlugs" : "config.categorySlug";
      throw new CatalogError(SECTION_MESSAGES.category(missing), field);
    }
  }
  if (s.type === "PRODUCT_GRID" && s.config.source === "manual") {
    const ids = [...new Set(s.config.productIds)];
    if ((await tx.product.count({ where: { id: { in: ids } } })) !== ids.length) {
      throw new CatalogError(SECTION_MESSAGES.product, "config.productIds");
    }
  }
  if (s.discountId && (await tx.discount.count({ where: { id: s.discountId } })) === 0) {
    throw new CatalogError(SECTION_MESSAGES.discount, "discountId");
  }
}

const toRow = (s: SectionFormData) => ({
  title: s.title,
  enabled: s.enabled,
  startsAt: s.startsAt,
  endsAt: s.endsAt,
  discountId: s.discountId,
  config: s.config as Prisma.InputJsonObject,
});

export async function createSection(data: SectionFormData): Promise<{ id: string }> {
  return db.$transaction(async (tx) => {
    await lockSections(tx);
    await assertReferences(tx, data);
    const last = await tx.homepageSection.aggregate({ _max: { position: true } });
    return tx.homepageSection.create({
      data: { ...toRow(data), type: data.type, position: (last._max.position ?? -1) + 1 },
      select: { id: true },
    });
  });
}

/** Uploaded images referenced anywhere in a config. */
function configImages(config: unknown): string[] {
  return (
    JSON.stringify(config).match(/(?:\/api\/uploads\/|https:\/\/res\.cloudinary\.com\/)[^"\\]+/g) ??
    []
  );
}

export async function updateSection(id: string, data: SectionFormData): Promise<void> {
  const before = await db.$transaction(async (tx) => {
    const current = await tx.homepageSection.findUnique({
      where: { id },
      select: { type: true, config: true },
    });
    if (!current) throw new CatalogError(SECTION_MESSAGES.missing);
    if (current.type !== data.type) throw new CatalogError(SECTION_MESSAGES.typeLocked);
    await assertReferences(tx, data);
    await tx.homepageSection.update({ where: { id }, data: toRow(data), select: { id: true } });
    return current.config;
  });
  await removeUnusedImages(configImages(before));
}

export async function setSectionEnabled(id: string, enabled: boolean): Promise<void> {
  await db.homepageSection.update({ where: { id }, data: { enabled }, select: { id: true } });
}

export async function moveSection(id: string, direction: MoveDirection): Promise<void> {
  await db.$transaction(async (tx) => {
    await lockSections(tx);
    const sections = await tx.homepageSection.findMany({
      orderBy: [{ position: "asc" }, { id: "asc" }],
      select: { id: true },
    });
    const order = moveItem(
      sections.map((s) => s.id),
      id,
      direction,
    );
    for (const [position, sectionId] of (order ?? []).entries()) {
      // updateMany: a section deleted meanwhile is simply skipped.
      await tx.homepageSection.updateMany({ where: { id: sectionId }, data: { position } });
    }
  });
}

export async function deleteSection(id: string): Promise<void> {
  const { config } = await db.homepageSection.delete({ where: { id }, select: { config: true } });
  await removeUnusedImages(configImages(config));
}

const ROW_SELECT = {
  id: true,
  type: true,
  title: true,
  position: true,
  enabled: true,
  startsAt: true,
  endsAt: true,
  config: true,
  discountId: true,
} as const;

const loadRows = () =>
  db.homepageSection.findMany({
    orderBy: [{ position: "asc" }, { id: "asc" }],
    select: ROW_SELECT,
  });

export async function listAdminSections(now: Date) {
  const [rows, ctx] = await Promise.all([loadRows(), getPricingContext()]);
  const visible = new Set(selectVisibleSections(rows, ctx.discounts, now).map((s) => s.id));
  return rows.map((row) => {
    const discount = ctx.discounts.find((d) => d.id === row.discountId);
    return {
      id: row.id,
      type: row.type,
      title: row.title,
      enabled: row.enabled,
      startsAt: row.startsAt,
      endsAt: row.endsAt,
      discountId: row.discountId,
      phase: periodPhase({ ...row, active: row.enabled }, now),
      /** What customers see right now (period, switch, linked discount and valid config). */
      visible: visible.has(row.id),
      discountLabel: discount?.label ?? null,
      discountPhase: discount ? discountPhase(discount, now) : null,
    };
  });
}
export type AdminSection = Awaited<ReturnType<typeof listAdminSections>>[number];

export async function getAdminSection(id: string) {
  return db.homepageSection.findUnique({ where: { id }, select: ROW_SELECT });
}

export type HomepagePreview = {
  /** Null = no promo bar section is visible (the shop shows its default messages). */
  promoMessages: string[] | null;
  sections: HomepageSection[];
};

/** Shows a section regardless of its switch, period and linked discount. */
const forced = (row: SectionRow): SectionRow => ({
  ...row,
  enabled: true,
  startsAt: null,
  endsAt: null,
  discountId: null,
});

/**
 * The homepage as a customer would see it, for admins only (callers check
 * `requireAdmin()`). `includeHidden` also shows switched-off and scheduled
 * sections; `draft` replaces or adds an unsaved section, always visible.
 */
export async function previewHomepage(
  options: { includeHidden: boolean; draft?: { id: string | null; section: SectionFormData } },
  now: Date,
): Promise<HomepagePreview> {
  const [saved, ctx] = await Promise.all([loadRows(), getPricingContext()]);
  let rows: SectionRow[] = options.includeHidden ? saved.map(forced) : saved;
  const { draft } = options;
  if (draft) {
    await assertReferences(db, draft.section);
    const existing = saved.find((r) => r.id === draft.id);
    const row = forced({
      ...toRow(draft.section),
      id: draft.id ?? "nova-sekcija",
      type: draft.section.type,
      position: existing?.position ?? Number.MAX_SAFE_INTEGER,
    });
    rows = [...rows.filter((r) => r.id !== row.id), row];
    // The shop shows only the first promo bar; the edited one must win here.
    if (row.type === ("PROMO_BAR" satisfies SectionType)) {
      rows = rows.filter((r) => r.type !== "PROMO_BAR" || r.id === row.id);
    }
  }
  const visible = selectVisibleSections(rows, ctx.discounts, now);
  const promo = visible.find((s) => s.type === "PROMO_BAR");
  return {
    promoMessages: promo?.type === "PROMO_BAR" ? promo.config.messages : null,
    sections: await resolveSections(visible, now),
  };
}

/** Select options of the section editor; categories are referenced by slug. */
export async function getSectionFormOptions() {
  const [categories, discounts] = await Promise.all([
    db.category.findMany({
      select: { id: true, parentId: true, name: true, slug: true, position: true },
    }),
    db.discount.findMany({
      orderBy: { createdAt: "desc" },
      select: { id: true, label: true },
    }),
  ]);
  return {
    categories: flattenCategories(categories).map((c) => ({
      value: c.slug,
      label: `${"— ".repeat(c.depth)}${c.name}`,
    })),
    discounts: discounts.map((d) => ({ value: d.id, label: d.label })),
  };
}
