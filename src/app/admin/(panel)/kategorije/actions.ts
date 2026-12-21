"use server";

import { requireAdmin } from "@/server/auth/guards";
import {
  createCategory,
  deleteCategory,
  moveCategory,
  updateCategory,
} from "@/server/admin/categories";
import {
  createColor,
  createSize,
  createSizeSystem,
  deleteColor,
  deleteSize,
  deleteSizeSystem,
  moveSize,
  renameSize,
  renameSizeSystem,
  updateColor,
} from "@/server/admin/categories-attributes";
import { runAction } from "@/server/admin/catalog-action";
import { revalidateCatalog } from "@/server/admin/catalog-revalidate";
import { byIdSchema, moveSchema } from "@/shared/schemas/admin-common";
import {
  categoryFormSchema,
  categoryUpdateSchema,
  colorFormSchema,
  colorUpdateSchema,
  sizeCreateSchema,
  sizeSystemFormSchema,
  sizeSystemUpdateSchema,
  sizeUpdateSchema,
} from "@/shared/schemas/category-admin";

export async function createCategoryAction(input: unknown) {
  await requireAdmin();
  return runAction(categoryFormSchema, input, async (data) => {
    const category = await createCategory(data);
    revalidateCatalog.categories();
    return { message: "Kategorija je dodana.", data: category };
  });
}

export async function updateCategoryAction(input: unknown) {
  await requireAdmin();
  return runAction(categoryUpdateSchema, input, async ({ id, ...data }) => {
    const result = await updateCategory(id, data);
    revalidateCatalog.categories();
    return { message: "Izmjene su sačuvane.", data: result };
  });
}

export async function moveCategoryAction(input: unknown) {
  await requireAdmin();
  return runAction(moveSchema, input, async ({ id, direction }) => {
    await moveCategory(id, direction);
    revalidateCatalog.categories();
    return { message: "Redoslijed je promijenjen.", data: null };
  });
}

export async function deleteCategoryAction(input: unknown) {
  await requireAdmin();
  return runAction(byIdSchema, input, async ({ id }) => {
    await deleteCategory(id);
    revalidateCatalog.categories();
    return { message: "Kategorija je obrisana.", data: null };
  });
}

export async function createSizeSystemAction(input: unknown) {
  await requireAdmin();
  return runAction(sizeSystemFormSchema, input, async ({ name }) => {
    await createSizeSystem(name);
    revalidateCatalog.attributes();
    return { message: "Tip veličina je dodan.", data: null };
  });
}

export async function renameSizeSystemAction(input: unknown) {
  await requireAdmin();
  return runAction(sizeSystemUpdateSchema, input, async ({ id, name }) => {
    await renameSizeSystem(id, name);
    revalidateCatalog.attributes();
    return { message: "Naziv je sačuvan.", data: null };
  });
}

export async function deleteSizeSystemAction(input: unknown) {
  await requireAdmin();
  return runAction(byIdSchema, input, async ({ id }) => {
    await deleteSizeSystem(id);
    revalidateCatalog.attributes();
    return { message: "Tip veličina je obrisan.", data: null };
  });
}

export async function createSizeAction(input: unknown) {
  await requireAdmin();
  return runAction(sizeCreateSchema, input, async ({ systemId, label }) => {
    await createSize(systemId, label);
    revalidateCatalog.attributes();
    return { message: "Veličina je dodana.", data: null };
  });
}

export async function renameSizeAction(input: unknown) {
  await requireAdmin();
  return runAction(sizeUpdateSchema, input, async ({ id, label }) => {
    await renameSize(id, label);
    revalidateCatalog.attributes();
    return { message: "Veličina je sačuvana.", data: null };
  });
}

export async function moveSizeAction(input: unknown) {
  await requireAdmin();
  return runAction(moveSchema, input, async ({ id, direction }) => {
    await moveSize(id, direction);
    revalidateCatalog.attributes();
    return { message: "Redoslijed je promijenjen.", data: null };
  });
}

export async function deleteSizeAction(input: unknown) {
  await requireAdmin();
  return runAction(byIdSchema, input, async ({ id }) => {
    await deleteSize(id);
    revalidateCatalog.attributes();
    return { message: "Veličina je obrisana.", data: null };
  });
}

export async function createColorAction(input: unknown) {
  await requireAdmin();
  return runAction(colorFormSchema, input, async (data) => {
    await createColor(data);
    revalidateCatalog.attributes();
    return { message: "Boja je dodana.", data: null };
  });
}

export async function updateColorAction(input: unknown) {
  await requireAdmin();
  return runAction(colorUpdateSchema, input, async ({ id, ...data }) => {
    await updateColor(id, data);
    revalidateCatalog.attributes();
    return { message: "Boja je sačuvana.", data: null };
  });
}

export async function deleteColorAction(input: unknown) {
  await requireAdmin();
  return runAction(byIdSchema, input, async ({ id }) => {
    await deleteColor(id);
    revalidateCatalog.attributes();
    return { message: "Boja je obrisana.", data: null };
  });
}
