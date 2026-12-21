"use server";

import { requireAdmin } from "@/server/auth/guards";
import { createBundle, deleteBundle, setBundleActive, updateBundle } from "@/server/admin/bundles";
import { runAction } from "@/server/admin/catalog-action";
import { revalidateCatalog } from "@/server/admin/catalog-revalidate";
import { byIdSchema, idSchema } from "@/shared/schemas/admin-common";
import { activeSchema, bundleFormSchema } from "@/shared/schemas/discount-admin";
import { z } from "@/shared/validation/messages";

const updateSchema = z.object({ id: idSchema, bundle: bundleFormSchema });

export async function createBundleAction(input: unknown) {
  await requireAdmin();
  return runAction(bundleFormSchema, input, async (data) => {
    const bundle = await createBundle(data);
    revalidateCatalog.bundles();
    return { message: "Komplet je dodan.", data: bundle };
  });
}

export async function updateBundleAction(input: unknown) {
  await requireAdmin();
  return runAction(updateSchema, input, async ({ id, bundle }) => {
    const result = await updateBundle(id, bundle);
    revalidateCatalog.bundles();
    return { message: "Izmjene su sačuvane.", data: result };
  });
}

export async function setBundleActiveAction(input: unknown) {
  await requireAdmin();
  return runAction(activeSchema, input, async ({ id, active }) => {
    await setBundleActive(id, active);
    revalidateCatalog.bundles();
    return { message: active ? "Komplet je uključen." : "Komplet je isključen.", data: null };
  });
}

export async function deleteBundleAction(input: unknown) {
  await requireAdmin();
  return runAction(byIdSchema, input, async ({ id }) => {
    await deleteBundle(id);
    revalidateCatalog.bundles();
    return { message: "Komplet je obrisan.", data: null };
  });
}
