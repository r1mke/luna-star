import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import { categoryHref } from "@/components/product/links";
import { SearchBox } from "@/components/search/search-box";
import { ListingBody } from "@/components/shop/listing-view";
import { cn } from "@/components/ui";
import { articlesWord } from "@/domain/search-text";
import { listProducts } from "@/server/catalog/listing";
import {
  getPopularCategories,
  searchCategoryCounts,
  searchMatchIds,
} from "@/server/catalog/search";
import {
  parseListingQuery,
  SEARCH_DEFAULT_SORT,
  SEARCH_SORTS,
  type RawSearchParams,
} from "@/shared/schemas/listing";
import { searchQuerySchema } from "@/shared/schemas/search";

export const metadata: Metadata = {
  title: "Pretraga",
  description: "Pretražite ponudu butika Luna Star.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/pretraga" },
};

/** Query parameter of the top-level category quick filter. */
const CATEGORY_PARAM = "kategorija";
const container = "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8";

type Props = { searchParams: Promise<RawSearchParams> };

/** `/pretraga?q=…` with the optional category; filters, sort and page are added by the listing. */
function searchPath(query: string, category?: string): string {
  const params = new URLSearchParams({ q: query });
  if (category) params.set(CATEGORY_PARAM, category);
  return `/pretraga?${params}`;
}

/**
 * Search results with the listing filters, sort (best match first by default)
 * and pagination, plus a quick filter by top-level category. Everything lives
 * in the URL; the server rebuilds the list.
 */
export default async function SearchPage({ searchParams }: Props) {
  const params = await searchParams;
  const raw = typeof params.q === "string" ? params.q : "";
  const parsed = searchQuerySchema.safeParse(raw);
  const query = parsed.success ? parsed.data : "";
  const tooLong = !parsed.success && raw.trim().length > 0;
  const listingQuery = parseListingQuery(params, {
    sorts: SEARCH_SORTS,
    defaultSort: SEARCH_DEFAULT_SORT,
  });

  await connection();
  const ids = query ? await searchMatchIds(query) : [];
  const [categories, popular] = await Promise.all([
    searchCategoryCounts(ids),
    ids.length === 0 ? getPopularCategories() : Promise.resolve([]),
  ]);
  const requested = params[CATEGORY_PARAM];
  // Only a category that has matches is applied; anything else shows all matches.
  const category = categories.find((c) => c.slug === requested)?.slug;
  const result =
    ids.length > 0
      ? await listProducts({ ...listingQuery, productIds: ids, categorySlug: category })
      : null;

  return (
    <>
      <div className={cn(container, "pt-8")}>
        <h1 className="font-serif text-4xl font-medium sm:text-5xl">Pretraga</h1>
        <SearchBox key={query} defaultValue={query} className="mt-6 max-w-xl" />

        {tooLong && (
          <p role="alert" className="mt-6 text-sale">
            Upit je predug. Skratite ga i pokušajte ponovo.
          </p>
        )}

        {result && (
          <>
            <p className="mt-6 text-muted" role="status">
              Pronađeno {ids.length} {articlesWord(ids.length)} za „{query}”
            </p>
            {categories.length > 1 && (
              <nav aria-label="Kategorije rezultata" className="mt-4">
                <ul className="flex flex-wrap gap-2.5">
                  {[{ slug: undefined, name: "Sve", count: ids.length }, ...categories].map((c) => {
                    const active = c.slug === category;
                    return (
                      <li key={c.slug ?? "sve"}>
                        <Link
                          href={searchPath(query, c.slug)}
                          scroll={false}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "inline-flex min-h-11 items-center gap-1.5 border px-4 text-[13px] font-semibold",
                            active
                              ? "border-navy bg-navy text-white"
                              : "border-[#D9D3C9] hover:border-navy",
                          )}
                        >
                          {c.name}
                          <span className={active ? "text-white/80" : "text-muted"}>
                            ({c.count})
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            )}
          </>
        )}

        {query && ids.length === 0 && (
          <div className="mt-10 max-w-xl" role="status">
            <h2 className="font-serif text-3xl font-medium">Nema rezultata za „{query}”</h2>
            <p className="mt-3 text-muted">
              Provjerite pravopis, probajte kraći ili općenitiji pojam (npr. „majica”, „jakna”) ili
              pregledajte kategorije.
            </p>
          </div>
        )}

        {popular.length > 0 && (
          <section aria-labelledby="popular-title" className="mt-10 pb-18">
            <h2 id="popular-title" className="text-[13px] font-bold tracking-widest uppercase">
              Popularne kategorije
            </h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {popular.map((c) => (
                <li key={c.slug}>
                  <Link
                    href={categoryHref(c.slug)}
                    className="inline-flex min-h-11 items-center border border-[#D9D3C9] px-4 text-sm font-semibold hover:border-navy"
                  >
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {result && (
        <ListingBody
          basePath={searchPath(query, category)}
          query={listingQuery}
          result={result}
          sorts={SEARCH_SORTS}
          defaultSort={SEARCH_DEFAULT_SORT}
          emptyMessage={`Nema artikala za „${query}” u ovoj kategoriji.`}
        />
      )}
    </>
  );
}
