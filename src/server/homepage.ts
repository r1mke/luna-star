import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import {
  getProductPriceDisplay,
  isBundleActive,
  isValidBundle,
  priceCart,
  type Bundle,
} from "@/domain";
import { CACHE_TAGS } from "@/server/cache-tags";
import { categoryHref, getCategoryTree } from "@/server/catalog/navigation";
import { getProductCards, listProducts, type ProductCardData } from "@/server/catalog/listing";
import { db } from "@/server/db";
import {
  selectVisibleSections,
  type SectionRow,
  type VisibleSection,
} from "@/server/homepage-sections";
import { getPricingContext, type PricingContext } from "@/server/pricing/context";
import type { HeroSlide } from "@/shared/schemas/homepage";

/** All homepage sections (enabled or not; visibility is decided per request). */
async function getSectionRows(): Promise<SectionRow[]> {
  "use cache";
  cacheTag(CACHE_TAGS.homepage);
  cacheLife("hours");
  return db.homepageSection.findMany({
    where: { enabled: true },
    orderBy: { position: "asc" },
    select: {
      id: true,
      type: true,
      title: true,
      position: true,
      enabled: true,
      startsAt: true,
      endsAt: true,
      config: true,
      discountId: true,
    },
  });
}

async function getVisibleSections(now: Date): Promise<VisibleSection[]> {
  const [rows, ctx] = await Promise.all([getSectionRows(), getPricingContext()]);
  return selectVisibleSections(rows, ctx.discounts, now);
}

/** Promo bar messages visible now; null when no PROMO_BAR section is visible. */
export async function getPromoBarMessages(now: Date): Promise<string[] | null> {
  const section = (await getVisibleSections(now)).find((s) => s.type === "PROMO_BAR");
  return section?.type === "PROMO_BAR" ? section.config.messages : null;
}

export type CategoryTile = {
  name: string;
  href: string;
  image: string | null;
  /** Subcategory names for compact tiles, e.g. "Ženska, Muška". */
  subtitle: string;
};

export type BundleCard = {
  id: string;
  name: string;
  description: string;
  image: string | null;
  /** Package price (feninga). */
  price: number;
  /** Sum of the items bought separately, with their own discounts. */
  separatePrice: number;
  products: { name: string; slug: string }[];
  /** Link target: the first product's page. */
  href: string;
};

export type HomepageSection =
  | { id: string; type: "HERO"; slides: HeroSlide[] }
  | {
      id: string;
      type: "CATEGORIES";
      title: string | null;
      featured: CategoryTile[];
      others: CategoryTile[];
    }
  | {
      id: string;
      type: "PRODUCT_GRID";
      title: string | null;
      href: string | null;
      products: ProductCardData[];
    }
  | {
      id: string;
      type: "PROMO_BANNER";
      title: string | null;
      eyebrow: string | null;
      text: string;
      ctaLabel: string | null;
      ctaHref: string | null;
    }
  | { id: string; type: "BUNDLES"; title: string | null; bundles: BundleCard[] }
  | {
      id: string;
      type: "TRUST_BAR";
      items: { icon: string | null; text: string; description: string | null }[];
    };

async function resolveCategories(
  section: Extract<VisibleSection, { type: "CATEGORIES" }>,
  now: Date,
): Promise<HomepageSection | null> {
  const tree = await getCategoryTree();
  const configured = section.config.categorySlugs
    .map((slug) => tree.bySlug[slug])
    .filter((n) => n !== undefined);
  if (configured.length === 0) return null;

  const featured = await Promise.all(
    configured.map(async (node) => {
      const fallback = node.imageUrl
        ? null
        : (await listProducts({ categorySlug: node.slug, pageSize: 1, now }))?.items[0]?.image?.url;
      return {
        name: node.name,
        href: categoryHref(node.slug),
        image: node.imageUrl ?? fallback ?? null,
        subtitle: node.children.map((c) => c.name).join(", "),
      };
    }),
  );
  const others = tree.roots
    .filter((root) => !configured.includes(root))
    .map((node) => ({
      name: node.name,
      href: categoryHref(node.slug),
      image: null,
      subtitle: node.children.map((c) => c.name).join(", "),
    }));
  return { id: section.id, type: "CATEGORIES", title: section.title, featured, others };
}

function gridHref(
  config: Extract<VisibleSection, { type: "PRODUCT_GRID" }>["config"],
): string | null {
  switch (config.source) {
    case "new":
      return "/novo";
    case "sale":
      return "/akcija";
    case "category":
      return categoryHref(config.categorySlug);
    default:
      return null;
  }
}

type BundleRow = {
  id: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string | null;
  active: boolean;
  startsAt: Date | null;
  endsAt: Date | null;
  items: {
    quantity: number;
    product: {
      id: string;
      name: string;
      slug: string;
      categoryId: string;
      basePrice: number;
      status: string;
      images: { url: string }[];
    };
  }[];
};

async function getBundleRows(): Promise<BundleRow[]> {
  "use cache";
  cacheTag(CACHE_TAGS.pricing, CACHE_TAGS.products);
  cacheLife("hours");
  return db.bundle.findMany({
    where: { active: true, OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }] },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      description: true,
      price: true,
      imageUrl: true,
      active: true,
      startsAt: true,
      endsAt: true,
      items: {
        select: {
          quantity: true,
          product: {
            select: {
              id: true,
              name: true,
              slug: true,
              categoryId: true,
              basePrice: true,
              status: true,
              images: {
                where: { isVideo: false },
                orderBy: { position: "asc" },
                take: 1,
                select: { url: true },
              },
            },
          },
        },
      },
    },
  });
}

/**
 * Bundle cards: only active, valid bundles whose products are all published
 * and whose package price actually beats buying separately — both totals come
 * from the domain (`priceCart` with one set vs. individual best discounts).
 */
export function toBundleCards(
  rows: readonly BundleRow[],
  ctx: Pick<PricingContext, "discounts" | "ancestors">,
  now: Date,
): BundleCard[] {
  const cards: BundleCard[] = [];
  for (const row of rows) {
    const bundle: Bundle = {
      id: row.id,
      name: row.name,
      price: row.price,
      active: row.active,
      startsAt: row.startsAt,
      endsAt: row.endsAt,
      items: row.items.map((i) => ({ productId: i.product.id, quantity: i.quantity })),
    };
    if (!isValidBundle(bundle) || !isBundleActive(bundle, now)) continue;
    if (row.items.some((i) => i.product.status !== "PUBLISHED")) continue;

    const lines = row.items.map((i) => ({
      variantId: i.product.id,
      productId: i.product.id,
      categoryIds: ctx.ancestors[i.product.categoryId] ?? [i.product.categoryId],
      unitPrice: i.product.basePrice,
      quantity: i.quantity,
    }));
    const separatePrice = lines.reduce(
      (sum, l) =>
        sum +
        getProductPriceDisplay({ ...l, price: l.unitPrice }, ctx.discounts, now).finalPrice *
          l.quantity,
      0,
    );
    const priced = priceCart({ cart: lines, discounts: ctx.discounts, bundles: [bundle], now });
    if (!priced.lines.some((l) => l.bundleId === bundle.id)) continue;

    const first = row.items[0]!.product;
    cards.push({
      id: row.id,
      name: row.name,
      description: row.description,
      image: row.imageUrl ?? first.images[0]?.url ?? null,
      price: priced.itemsTotal,
      separatePrice,
      products: row.items.map((i) => ({ name: i.product.name, slug: i.product.slug })),
      href: `/proizvod/${first.slug}`,
    });
  }
  return cards;
}

/** Homepage body (everything except the promo bar), resolved for `now`. */
export async function getHomepage(now: Date): Promise<HomepageSection[]> {
  return resolveSections(await getVisibleSections(now), now);
}

/** Loads products, categories and bundles for the given sections (also used by the admin preview). */
export async function resolveSections(
  sections: readonly VisibleSection[],
  now: Date,
): Promise<HomepageSection[]> {
  const resolved = await Promise.all(
    sections.map(async (section): Promise<HomepageSection | null> => {
      switch (section.type) {
        case "HERO":
          return { id: section.id, type: "HERO", slides: section.config.slides };
        case "CATEGORIES":
          return resolveCategories(section, now);
        case "PRODUCT_GRID": {
          const { config } = section;
          const products = await getProductCards(
            config.source === "category"
              ? { source: "category", categorySlug: config.categorySlug, limit: config.limit }
              : config.source === "manual"
                ? { source: "manual", productIds: config.productIds, limit: config.limit }
                : { source: config.source, limit: config.limit },
            now,
          );
          if (products.length === 0) return null;
          return {
            id: section.id,
            type: "PRODUCT_GRID",
            title: section.title,
            href: gridHref(config),
            products,
          };
        }
        case "PROMO_BANNER":
          return {
            id: section.id,
            type: "PROMO_BANNER",
            title: section.title,
            eyebrow: section.config.eyebrow ?? null,
            text: section.config.text,
            ctaLabel: section.config.ctaLabel ?? null,
            ctaHref: section.config.ctaHref ?? null,
          };
        case "BUNDLES": {
          const [rows, ctx] = await Promise.all([getBundleRows(), getPricingContext()]);
          const bundles = toBundleCards(rows, ctx, now).slice(0, section.config.limit);
          if (bundles.length === 0) return null;
          return { id: section.id, type: "BUNDLES", title: section.title, bundles };
        }
        case "TRUST_BAR":
          return {
            id: section.id,
            type: "TRUST_BAR",
            items: section.config.items.map((i) => ({
              icon: i.icon ?? null,
              text: i.text,
              description: i.description ?? null,
            })),
          };
        case "PROMO_BAR":
          return null; // rendered by the layout
      }
    }),
  );
  return resolved.filter((s) => s !== null);
}
