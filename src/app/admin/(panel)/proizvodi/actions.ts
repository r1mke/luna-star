"use server";

import { requireAdmin } from "@/server/auth/guards";
import { runAction } from "@/server/admin/catalog-action";
import { revalidateCatalog } from "@/server/admin/catalog-revalidate";
import {
  createProduct,
  deleteProduct,
  setProductStatus,
  updateProduct,
} from "@/server/admin/products";
import { deleteImage, moveImage, updateImageAlt } from "@/server/admin/products-images";
import { searchPickerProducts } from "@/server/admin/products-queries";
import {
  addProductColor,
  addVariant,
  applyStockChanges,
  moveProductColor,
  removeProductColor,
  removeVariant,
} from "@/server/admin/products-variants";
import { byIdSchema, moveSchema } from "@/shared/schemas/admin-common";
import {
  PRODUCT_STATUS_LABELS,
  imageAltSchema,
  pickerQuerySchema,
  productColorMoveSchema,
  productColorSchema,
  productFormSchema,
  productStatusSchema,
  productUpdateSchema,
  stockChangesSchema,
  variantCreateSchema,
} from "@/shared/schemas/product-admin";

export async function createProductAction(input: unknown) {
  await requireAdmin();
  return runAction(productFormSchema, input, async (data) => {
    const product = await createProduct(data);
    revalidateCatalog.product(product.id);
    return { message: "Proizvod je sačuvan kao nacrt.", data: product };
  });
}

export async function updateProductAction(input: unknown) {
  await requireAdmin();
  return runAction(productUpdateSchema, input, async ({ id, ...data }) => {
    const result = await updateProduct(id, data);
    revalidateCatalog.product(id);
    return { message: "Izmjene su sačuvane.", data: result };
  });
}

export async function setProductStatusAction(input: unknown) {
  await requireAdmin();
  return runAction(productStatusSchema, input, async ({ id, status }) => {
    await setProductStatus(id, status);
    revalidateCatalog.product(id);
    return { message: `Novi status: ${PRODUCT_STATUS_LABELS[status]}.`, data: null };
  });
}

export async function deleteProductAction(input: unknown) {
  await requireAdmin();
  return runAction(byIdSchema, input, async ({ id }) => {
    await deleteProduct(id);
    revalidateCatalog.productDeleted(id);
    return { message: "Proizvod je obrisan.", data: null };
  });
}

export async function addProductColorAction(input: unknown) {
  await requireAdmin();
  return runAction(productColorSchema, input, async ({ productId, colorId }) => {
    await addProductColor(productId, colorId);
    revalidateCatalog.product(productId);
    return { message: "Boja je dodana.", data: null };
  });
}

export async function removeProductColorAction(input: unknown) {
  await requireAdmin();
  return runAction(productColorSchema, input, async ({ productId, colorId }) => {
    await removeProductColor(productId, colorId);
    revalidateCatalog.product(productId);
    return { message: "Boja je uklonjena.", data: null };
  });
}

export async function moveProductColorAction(input: unknown) {
  await requireAdmin();
  return runAction(productColorMoveSchema, input, async ({ productId, colorId, direction }) => {
    await moveProductColor(productId, colorId, direction);
    revalidateCatalog.product(productId);
    return { message: "Redoslijed je promijenjen.", data: null };
  });
}

export async function addVariantAction(input: unknown) {
  await requireAdmin();
  return runAction(variantCreateSchema, input, async ({ productId, colorId, sizeId }) => {
    await addVariant(productId, colorId, sizeId);
    revalidateCatalog.product(productId);
    return { message: "Veličina je dodana.", data: null };
  });
}

export async function removeVariantAction(input: unknown) {
  await requireAdmin();
  return runAction(byIdSchema, input, async ({ id }) => {
    revalidateCatalog.product(await removeVariant(id));
    return { message: "Veličina je uklonjena.", data: null };
  });
}

/** Stock is changed by the submitted deltas; the client never sets an absolute value. */
export async function applyStockChangesAction(input: unknown) {
  const user = await requireAdmin();
  return runAction(stockChangesSchema, input, async (data) => {
    const stock = await applyStockChanges(data, user.id);
    revalidateCatalog.product(data.productId);
    return { message: "Zaliha je sačuvana.", data: stock };
  });
}

export async function updateImageAltAction(input: unknown) {
  await requireAdmin();
  return runAction(imageAltSchema, input, async ({ id, alt }) => {
    revalidateCatalog.product(await updateImageAlt(id, alt));
    return { message: "Opis fotografije je sačuvan.", data: null };
  });
}

export async function moveImageAction(input: unknown) {
  await requireAdmin();
  return runAction(moveSchema, input, async ({ id, direction }) => {
    revalidateCatalog.product(await moveImage(id, direction));
    return { message: "Redoslijed je promijenjen.", data: null };
  });
}

export async function deleteImageAction(input: unknown) {
  await requireAdmin();
  return runAction(byIdSchema, input, async ({ id }) => {
    revalidateCatalog.product(await deleteImage(id));
    return { message: "Fotografija je obrisana.", data: null };
  });
}

/** Product picker used by the discount, bundle and homepage forms. */
export async function searchProductsAction(input: unknown) {
  await requireAdmin();
  return runAction(pickerQuerySchema, input, async ({ q }) => ({
    message: "",
    data: await searchPickerProducts(q, new Date()),
  }));
}
