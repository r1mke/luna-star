import type { Metadata } from "next";
import { connection } from "next/server";

import { ListingBody, ListingHeader } from "@/components/shop/listing-view";
import { listProducts } from "@/server/catalog/listing";
import { pageMetadata } from "@/shared/page-metadata";
import { listingHref, parseListingQuery, type RawSearchParams } from "@/shared/schemas/listing";

const PATH = "/novo";
const TITLE = "Novo";
const DESCRIPTION =
  "Novi artikli u butiku Luna Star Kakanj: ženska, muška i dječija odjeća, obuća i aksesoari. Dostava na području cijele BiH, plaćanje pouzećem.";

type Props = { searchParams: Promise<RawSearchParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { page } = parseListingQuery(await searchParams);
  const canonical = listingHref(PATH, { page });
  const title = page > 1 ? `${TITLE} – stranica ${page}` : TITLE;
  return pageMetadata({ title, description: DESCRIPTION, path: canonical });
}

/** Products flagged "Novo" by the admin, newest first by default. */
export default async function NewPage({ searchParams }: Props) {
  const query = parseListingQuery(await searchParams);
  await connection();
  const result = (await listProducts({ ...query, isNew: true }))!;
  return (
    <>
      <ListingHeader
        crumbs={[{ label: "Početna", href: "/" }, { label: TITLE }]}
        title="Novo u ponudi"
        description="Najnoviji komadi u našem butiku."
      />
      <ListingBody
        basePath={PATH}
        query={query}
        result={result}
        emptyMessage="Uskoro stižu novi artikli."
      />
    </>
  );
}
