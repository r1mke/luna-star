"use client";

import { useState } from "react";

import type { PickerProduct } from "@/server/admin/products-queries";

/** Forms keep product ids; this remembers the product details to show for them. */
export function usePicked(initial: readonly PickerProduct[]) {
  const [picked, setPicked] = useState<readonly PickerProduct[]>([]);
  const known = new Map([...picked, ...initial].map((p) => [p.id, p]));
  return {
    byIds: (ids: readonly string[]) => ids.flatMap((id) => known.get(id) ?? []),
    remember: (products: readonly PickerProduct[]) =>
      setPicked((prev) => [
        ...prev.filter((p) => !products.some((n) => n.id === p.id)),
        ...products,
      ]),
  };
}
