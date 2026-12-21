import type { Metadata } from "next";
import Form from "next/form";
import Image from "next/image";
import Link from "next/link";

import { EmptyState, PageShell, StatusPill } from "@/components/admin/catalog/page-shell";
import { PRODUCT_STATUS_TONES } from "@/components/admin/catalog/tones";
import { Button, ButtonLink, Input, Label } from "@/components/ui";
import { flattenCategories } from "@/domain/category-rules";
import { requireAdmin } from "@/server/auth/guards";
import {
  getProductFormOptions,
  listAdminProducts,
  type AdminProductListItem,
} from "@/server/admin/products-queries";
import { formatKM } from "@/shared/format";
import {
  PRODUCT_STATUSES,
  PRODUCT_STATUS_LABELS,
  parseProductListQuery,
  productListHref,
  type ProductListQuery,
} from "@/shared/schemas/product-admin";

export const metadata: Metadata = { title: "Proizvodi" };

const select =
  "min-h-11 w-full rounded-sm border border-line bg-white px-3 text-base text-navy focus-visible:border-navy";

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const query = parseProductListQuery(await searchParams);
  const [list, { categories }] = await Promise.all([
    listAdminProducts(query),
    getProductFormOptions(),
  ]);
  const filtered = Boolean(query.q || query.status || query.categoryId || query.lowStock);

  return (
    <PageShell
      title="Proizvodi"
      actions={<ButtonLink href="/admin/proizvodi/novi">Novi proizvod</ButtonLink>}
    >
      <Form
        // Uncontrolled fields: remount when the URL changes (back button, reset).
        key={productListHref(query)}
        action="/admin/proizvodi"
        role="search"
        className="mb-6 grid gap-4 rounded-sm border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div>
          <Label htmlFor="proizvodi-q">Pretraga</Label>
          <Input
            id="proizvodi-q"
            name="q"
            type="search"
            placeholder="Naziv ili SKU"
            defaultValue={query.q}
          />
        </div>
        <div>
          <Label htmlFor="proizvodi-status">Status</Label>
          <select
            id="proizvodi-status"
            name="status"
            defaultValue={query.status ?? ""}
            className={select}
          >
            <option value="">Svi</option>
            {PRODUCT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {PRODUCT_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="proizvodi-kategorija">Kategorija</Label>
          <select
            id="proizvodi-kategorija"
            name="kategorija"
            defaultValue={query.categoryId ?? ""}
            className={select}
          >
            <option value="">Sve</option>
            {flattenCategories(categories).map((c) => (
              <option key={c.id} value={c.id}>
                {"— ".repeat(c.depth)}
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 self-end text-[15px]">
          <input
            type="checkbox"
            name="zaliha"
            value="niska"
            defaultChecked={query.lowStock}
            className="size-5 accent-navy"
          />
          Niska zaliha (≤ {list.stockLowThreshold})
        </label>
        <div className="flex flex-wrap gap-3 sm:col-span-2 lg:col-span-4">
          <Button type="submit">Prikaži</Button>
          {filtered && (
            <ButtonLink href="/admin/proizvodi" variant="ghost">
              Poništi filtere
            </ButtonLink>
          )}
        </div>
      </Form>

      <p className="mb-3 text-sm text-muted">Ukupno: {list.total}</p>
      {list.items.length === 0 ? (
        <EmptyState>
          {filtered ? "Nema proizvoda za ove filtere." : "Još nema proizvoda. Dodajte prvi."}
        </EmptyState>
      ) : (
        <ul className="divide-y divide-line rounded-sm border border-line bg-white">
          {list.items.map((product) => (
            <ProductRow key={product.id} product={product} />
          ))}
        </ul>
      )}
      <Pages query={query} page={list.page} pageCount={list.pageCount} />
    </PageShell>
  );
}

function ProductRow({ product }: { product: AdminProductListItem }) {
  return (
    <li className="relative flex gap-4 p-3 hover:bg-cream sm:items-center sm:p-4">
      <span className="relative h-20 w-16 shrink-0 overflow-hidden rounded-sm bg-cream">
        {product.imageUrl && (
          <Image src={product.imageUrl} alt="" fill sizes="64px" className="object-cover" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <Link
          href={`/admin/proizvodi/${product.id}`}
          className="font-semibold break-words after:absolute after:inset-0"
        >
          {product.name}
        </Link>
        <p className="mt-0.5 text-sm text-muted">
          {product.categoryName}
          {product.isFeatured && " · istaknuto"}
          {product.isNew && " · novo"}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[15px]">
          <StatusPill tone={PRODUCT_STATUS_TONES[product.status]}>
            {PRODUCT_STATUS_LABELS[product.status]}
          </StatusPill>
          <span className="font-semibold whitespace-nowrap">{formatKM(product.basePrice)}</span>
          <span className="whitespace-nowrap">
            {product.variantCount === 0 ? "bez veličina" : `na stanju: ${product.stock}`}
          </span>
          {product.lowVariants > 0 && (
            <span className="font-semibold text-sale">
              niska zaliha: {product.lowVariants} od {product.variantCount}
            </span>
          )}
        </div>
      </div>
    </li>
  );
}

function Pages({
  query,
  page,
  pageCount,
}: {
  query: ProductListQuery;
  page: number;
  pageCount: number;
}) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label="Stranice" className="mt-6 flex flex-wrap items-center justify-center gap-4">
      {page > 1 && (
        <ButtonLink
          href={productListHref({ ...query, page: page - 1 })}
          rel="prev"
          variant="outline"
        >
          Prethodna
        </ButtonLink>
      )}
      <span className="text-[15px]">
        Stranica {page} od {pageCount}
      </span>
      {page < pageCount && (
        <ButtonLink
          href={productListHref({ ...query, page: page + 1 })}
          rel="next"
          variant="outline"
        >
          Sljedeća
        </ButtonLink>
      )}
    </nav>
  );
}
