import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { JsonLd } from "@/components/json-ld";
import { ListingBody, ListingHeader } from "@/components/shop/listing-view";
import { absoluteUrl } from "@/server/absolute-url";
import { listProducts } from "@/server/catalog/listing";
import { categoryHref, getCategoryTree } from "@/server/catalog/navigation";
import { categoryPath } from "@/server/catalog/category-tree";
import { breadcrumbJsonLd } from "@/server/seo/json-ld";
import { pageMetadata } from "@/shared/page-metadata";
import { listingHref, parseListingQuery, type RawSearchParams } from "@/shared/schemas/listing";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<RawSearchParams>;
};

function excerpt(text: string | null, max = 160): string | undefined {
  if (!text) return undefined;
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params;
  const tree = await getCategoryTree();
  const node = tree.bySlug[slug];
  if (!node) return { title: "Stranica nije pronađena", robots: { index: false } };

  const query = parseListingQuery(await searchParams);
  const path = categoryPath(tree, slug).map((n) => n.name);
  const baseTitle = node.seoTitle ?? path.join(" – ");
  const title = query.page > 1 ? `${baseTitle} – stranica ${query.page}` : baseTitle;
  const description = node.seoDescription ?? excerpt(node.description);
  // Canonical drops filters and sort but keeps the page, so filtered URLs are not indexed as duplicates.
  const canonical = listingHref(categoryHref(slug), { page: query.page });
  return pageMetadata({ title, description, path: canonical });
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const tree = await getCategoryTree();
  const node = tree.bySlug[slug];
  if (!node) notFound();

  const query = parseListingQuery(await searchParams);
  // Prices depend on today's discounts: render per request.
  await connection();
  const result = await listProducts({ ...query, categorySlug: slug });
  if (!result) notFound();

  const path = categoryPath(tree, slug);
  const parent = path.length > 1 ? path[path.length - 2]! : null;
  // Chips: a top-level category lists its children; a subcategory lists its siblings.
  const chipsOf = node.children.length > 0 ? node : parent;
  const subcategories = chipsOf
    ? [
        { label: "Sve", href: categoryHref(chipsOf.slug), active: chipsOf.id === node.id },
        ...chipsOf.children.map((child) => ({
          label: child.name,
          href: categoryHref(child.slug),
          active: child.id === node.id,
        })),
      ]
    : [];

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd(
          path.map((n) => ({ name: n.name, path: categoryHref(n.slug) })),
          absoluteUrl,
        )}
      />
      <ListingHeader
        crumbs={[
          { label: "Početna", href: "/" },
          ...path.map((n, i) =>
            i === path.length - 1
              ? { label: n.name }
              : { label: n.name, href: categoryHref(n.slug) },
          ),
        ]}
        title={node.name}
        description={node.description}
        subcategories={subcategories}
      />
      <ListingBody basePath={categoryHref(slug)} query={query} result={result} />
    </>
  );
}
