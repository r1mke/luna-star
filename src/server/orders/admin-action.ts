import "server-only";

import { refresh, revalidateTag } from "next/cache";
import type { z } from "zod";

import { FIX_ERRORS, type AdminFormState } from "@/components/admin/form-state";
import { CACHE_TAGS, productTag } from "@/server/cache-tags";
import { adminFieldErrors } from "@/shared/schemas/admin-common";

import type { AdminResult } from "./admin-result";

/** Helpers for thin admin server actions: parse → service → revalidate → form state. */

export const invalidInput = (error: z.ZodError): AdminFormState => ({
  status: "error",
  message: FIX_ERRORS,
  fieldErrors: adminFieldErrors(error),
});

/** Listings and product pages show availability, so they are refreshed when stock changed. */
export function revalidateStock(productIds: readonly string[]): void {
  if (productIds.length === 0) return;
  revalidateTag(CACHE_TAGS.products, "max");
  for (const id of productIds) revalidateTag(productTag(id), "max");
}

/**
 * Service result → form state. The page is re-rendered also after a failure:
 * the usual reason is that someone else changed the record meanwhile.
 */
export function finish<T>(
  result: AdminResult<T>,
  message: string | ((value: T) => string),
): AdminFormState {
  refresh();
  if (!result.ok) return { status: "error", message: result.message };
  return {
    status: "success",
    message: typeof message === "string" ? message : message(result.value),
  };
}
