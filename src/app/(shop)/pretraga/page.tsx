import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import { categoryHref } from "@/components/product/links";
import { ProductGrid } from "@/components/product/related-products";
import { SearchBox } from "@/components/search/search-box";
import { articlesWord } from "@/domain/search-text";
import { getPopularCategories, searchProducts } from "@/server/catalog/search";
import { searchQuerySchema } from "@/shared/schemas/search";

export const metadata: Metadata = {
  title: "Pretraga",
  description: "Pretražite ponudu butika Mavi Star.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/pretraga" },
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function SearchPage({ searchParams }: Props) {
  const { q } = await searchParams;
  const raw = typeof q === "string" ? q : "";
  const parsed = searchQuerySchema.safeParse(raw);
  const query = parsed.success ? parsed.data : "";
  const tooLong = !parsed.success && raw.trim().length > 0;

  await connection();
  const [results, categories] = await Promise.all([
    query ? searchProducts(query, { now: new Date() }) : Promise.resolve([]),
    getPopularCategories(),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 pb-18 sm:px-6">
      <h1 className="font-serif text-4xl font-medium sm:text-5xl">Pretraga</h1>
      <SearchBox key={query} defaultValue={query} className="mt-6 max-w-xl" />

      {tooLong && (
        <p role="alert" className="mt-6 text-sale">
          Upit je predug. Skratite ga i pokušajte ponovo.
        </p>
      )}

      {query && results.length > 0 && (
        <>
          <p className="mt-6 mb-6 text-muted" role="status">
            Pronađeno {results.length} {articlesWord(results.length)} za „{query}”
          </p>
          <ProductGrid products={results} />
        </>
      )}

      {query && results.length === 0 && (
        <div className="mt-10 max-w-xl" role="status">
          <h2 className="font-serif text-3xl font-medium">Nema rezultata za „{query}”</h2>
          <p className="mt-3 text-muted">
            Provjerite pravopis, probajte kraći ili općenitiji pojam (npr. „majica”, „jakna”) ili
            pregledajte kategorije.
          </p>
        </div>
      )}

      {(!query || results.length === 0) && categories.length > 0 && (
        <section aria-labelledby="popular-title" className="mt-10">
          <h2 id="popular-title" className="text-[13px] font-bold tracking-widest uppercase">
            Popularne kategorije
          </h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {categories.map((c) => (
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
  );
}
