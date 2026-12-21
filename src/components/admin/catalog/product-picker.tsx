"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { searchProductsAction } from "@/app/admin/(panel)/proizvodi/actions";
import { Button, FieldError, Input, Label } from "@/components/ui";
import { moveItem } from "@/domain/ordering";
import type { PickerProduct } from "@/server/admin/products-queries";
import { formatKM } from "@/shared/format";

const SEARCH_DELAY_MS = 250;

/** Searches products on the server and keeps an (ordered) selection. */
export function ProductPicker({
  label,
  selected,
  onChange,
  error,
  max,
  ordered,
  renderExtra,
}: {
  label: string;
  selected: readonly PickerProduct[];
  onChange: (products: PickerProduct[]) => void;
  error?: string;
  max: number;
  /** Shows arrows; the order matters (homepage grid). */
  ordered?: boolean;
  /** Extra controls per selected product, e.g. quantity. */
  renderExtra?: (product: PickerProduct) => ReactNode;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PickerProduct[] | null>(null);
  const [failed, setFailed] = useState(false);
  const latest = useRef(0);

  useEffect(() => {
    const q = query.trim();
    const request = ++latest.current;
    if (q === "") return;
    const timer = window.setTimeout(async () => {
      const result = await searchProductsAction({ q }).catch(() => null);
      if (request !== latest.current) return; // a newer search is running
      setFailed(!result?.ok);
      setResults(result?.ok ? result.data : []);
    }, SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [query]);

  const shown = query.trim() === "" ? null : results;
  const isSelected = (p: PickerProduct) => selected.some((s) => s.id === p.id);

  function move(productId: string, direction: "up" | "down") {
    const order = moveItem(
      selected.map((p) => p.id),
      productId,
      direction,
    );
    if (order) onChange(order.map((pid) => selected.find((p) => p.id === pid)!));
  }

  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="search"
        value={query}
        placeholder="Naziv ili SKU"
        autoComplete="off"
        errorId={error ? `${id}-error` : undefined}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.preventDefault(); // don't submit the form
        }}
      />
      <FieldError id={`${id}-error`} message={error} />
      <p role="status" className="sr-only">
        {shown && `Pronađeno: ${shown.length}`}
      </p>
      {shown && (
        <ul
          aria-label="Rezultati pretrage"
          className="mt-2 max-h-80 divide-y divide-line overflow-y-auto rounded-sm border border-line"
        >
          {shown.length === 0 && (
            <li className="px-3 py-3 text-sm text-muted">
              {failed ? "Pretraga nije uspjela. Pokušajte ponovo." : "Nema rezultata."}
            </li>
          )}
          {shown.map((product) => (
            <li key={product.id} className="flex items-center gap-3 px-3 py-1.5">
              <ProductLine product={product} />
              <Button
                variant="ghost"
                aria-label={`Dodaj ${product.name}`}
                disabled={isSelected(product) || selected.length >= max}
                onClick={() => onChange([...selected, product])}
              >
                {isSelected(product) ? "Dodano" : "Dodaj"}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {selected.length > 0 && (
        <ul
          aria-label="Odabrani proizvodi"
          className="mt-3 divide-y divide-line border-y border-line"
        >
          {selected.map((product, i) => (
            <li key={product.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
              <ProductLine product={product} />
              {renderExtra?.(product)}
              {ordered && (
                <span className="inline-flex">
                  <Button
                    variant="ghost"
                    className="w-11 px-0!"
                    aria-label={`Pomjeri gore: ${product.name}`}
                    disabled={i === 0}
                    onClick={() => move(product.id, "up")}
                  >
                    ↑
                  </Button>
                  <Button
                    variant="ghost"
                    className="w-11 px-0!"
                    aria-label={`Pomjeri dolje: ${product.name}`}
                    disabled={i === selected.length - 1}
                    onClick={() => move(product.id, "down")}
                  >
                    ↓
                  </Button>
                </span>
              )}
              <Button
                variant="ghost"
                aria-label={`Ukloni ${product.name}`}
                onClick={() => onChange(selected.filter((p) => p.id !== product.id))}
              >
                Ukloni
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ProductLine({ product }: { product: PickerProduct }) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-3">
      <span className="relative h-12 w-10 shrink-0 overflow-hidden rounded-sm bg-cream">
        {product.imageUrl && (
          <Image src={product.imageUrl} alt="" fill sizes="40px" className="object-cover" />
        )}
      </span>
      <span className="min-w-0 text-[15px]">
        <span className="block break-words">{product.name}</span>
        <span className="text-sm text-muted">
          {formatKM(product.price)}
          {!product.published && " · nije objavljen"}
        </span>
      </span>
    </span>
  );
}
