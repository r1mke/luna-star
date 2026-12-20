import Link from "next/link";

import { SearchBox } from "@/components/search/search-box";
import { ButtonLink, StarIcon } from "@/components/ui";

/** Unknown, unpublished or archived product. */
export default function ProductNotFound() {
  return (
    <section className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center">
      <StarIcon size={28} className="text-gold" />
      <p className="mt-4 text-sm font-semibold tracking-widest text-muted">404</p>
      <h1 className="mt-2 font-serif text-4xl font-semibold text-navy sm:text-5xl">
        Proizvod nije pronađen
      </h1>
      <p className="mt-4 text-muted">
        Artikal koji tražite više nije u ponudi ili je link neispravan. Probajte ga pronaći
        pretragom.
      </p>
      <div className="mt-8 w-full max-w-md text-left">
        <SearchBox />
      </div>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <ButtonLink href="/">Nazad na početnu</ButtonLink>
        <Link
          href="/pretraga"
          className="inline-flex min-h-11 items-center px-2 font-semibold underline underline-offset-4"
        >
          Sva pretraga
        </Link>
      </div>
    </section>
  );
}
