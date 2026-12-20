import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { CACHE_TAGS } from "@/server/cache-tags";
import { db } from "@/server/db";

import { buildCategoryTree, type CategoryTree } from "./category-tree";

export type { CategoryNode, CategoryTree } from "./category-tree";

/**
 * Visible category tree for navigation, category pages and listings.
 * Cached; admin category writes call `revalidateTag(CACHE_TAGS.categories)`.
 */
export async function getCategoryTree(): Promise<CategoryTree> {
  "use cache";
  cacheTag(CACHE_TAGS.categories);
  cacheLife("hours");

  const rows = await db.category.findMany({
    select: {
      id: true,
      parentId: true,
      name: true,
      slug: true,
      description: true,
      seoTitle: true,
      seoDescription: true,
      imageUrl: true,
      position: true,
      isVisible: true,
    },
  });
  return buildCategoryTree(rows);
}

export type NavItem = {
  label: string;
  href: string;
  /** Sale link is highlighted in the sale colour. */
  tone?: "sale";
  children: { label: string; href: string }[];
};

export const categoryHref = (slug: string) => `/kategorija/${slug}`;

/** Main navigation: visible top-level categories with their subcategories, then Akcija and Novo. */
export async function getMainNavigation(): Promise<NavItem[]> {
  const tree = await getCategoryTree();
  return [
    ...tree.roots.map((root) => ({
      label: root.name,
      href: categoryHref(root.slug),
      children: root.children.map((child) => ({
        label: child.name,
        href: categoryHref(child.slug),
      })),
    })),
    { label: "Akcija", href: "/akcija", tone: "sale" as const, children: [] },
    { label: "Novo", href: "/novo", children: [] },
  ];
}
