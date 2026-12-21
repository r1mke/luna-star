"use server";

import { requireAdmin } from "@/server/auth/guards";
import { runAction } from "@/server/admin/catalog-action";
import { revalidateCatalog } from "@/server/admin/catalog-revalidate";
import {
  createDiscount,
  deleteDiscount,
  previewDiscount,
  setDiscountActive,
  updateDiscount,
} from "@/server/admin/discounts";
import { byIdSchema, idSchema } from "@/shared/schemas/admin-common";
import { activeSchema, discountFormSchema } from "@/shared/schemas/discount-admin";
import { z } from "@/shared/validation/messages";

const updateSchema = z.object({ id: idSchema, discount: discountFormSchema });
const previewSchema = z.object({ id: idSchema.nullable(), discount: discountFormSchema });

export async function createDiscountAction(input: unknown) {
  await requireAdmin();
  return runAction(discountFormSchema, input, async (data) => {
    const discount = await createDiscount(data);
    revalidateCatalog.discounts();
    return { message: "Sniženje je dodano.", data: discount };
  });
}

export async function updateDiscountAction(input: unknown) {
  await requireAdmin();
  return runAction(updateSchema, input, async ({ id, discount }) => {
    await updateDiscount(id, discount);
    revalidateCatalog.discounts();
    return { message: "Izmjene su sačuvane.", data: null };
  });
}

export async function setDiscountActiveAction(input: unknown) {
  await requireAdmin();
  return runAction(activeSchema, input, async ({ id, active }) => {
    await setDiscountActive(id, active);
    revalidateCatalog.discounts();
    return { message: active ? "Sniženje je uključeno." : "Sniženje je isključeno.", data: null };
  });
}

export async function deleteDiscountAction(input: unknown) {
  await requireAdmin();
  return runAction(byIdSchema, input, async ({ id }) => {
    await deleteDiscount(id);
    revalidateCatalog.discounts();
    return { message: "Sniženje je obrisano.", data: null };
  });
}

/** Read-only: affected products and their prices for the unsaved form. */
export async function previewDiscountAction(input: unknown) {
  await requireAdmin();
  return runAction(previewSchema, input, async ({ id, discount }) => ({
    message: "",
    data: await previewDiscount(id, discount, new Date()),
  }));
}
