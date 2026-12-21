import type { Metadata } from "next";
import { connection } from "next/server";

import { ListingBody, ListingHeader } from "@/components/shop/listing-view";
import { listProducts } from "@/server/catalog/listing";
import { pageMetadata } from "@/shared/page-metadata";
import { listingHref, parseListingQuery, type RawSearchParams } from "@/shared/schemas/listing";

const PATH = "/akcija";
const TITLE = "Akcija";
const DESCRIPTION =
  "Artikli na sniženju u butiku Luna Star Kakanj. Cijene sa popustom važe dok akcija traje; dostava na području cijele BiH i plaćanje pouzećem.";

type Props = { searchParams: Promise<RawSearchParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { page } = parseListingQuery(await searchParams);
  const canonical = listingHref(PATH, { page });
  const title = page > 1 ? `${TITLE} – stranica ${page}` : TITLE;
  return pageMetadata({ title, description: DESCRIPTION, path: canonical });
}

/** Every product with a discount active right now (the domain decides, per request). */
export default async function SalePage({ searchParams }: Props) {
  const query = { ...parseListingQuery(await searchParams), onSale: true };
  await connection();
  const result = (await listProducts(query))!;
  return (
    <>
      <ListingHeader
        crumbs={[{ label: "Početna", href: "/" }, { label: TITLE }]}
        title={TITLE}
        description="Svi artikli koji su trenutno na sniženju."
      />
      <ListingBody
        basePath={PATH}
        query={{ ...query, onSale: false }}
        result={result}
        showSaleFilter={false}
        emptyMessage="Trenutno nema artikala na akciji. Svratite uskoro!"
      />
    </>
  );
}
