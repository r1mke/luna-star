import { revalidateTag } from "next/cache";

import { describeError } from "@/server/admin/catalog-action";
import { addProductImage } from "@/server/admin/products-images";
import { requireAdmin } from "@/server/auth/guards";
import { CACHE_TAGS, productTag } from "@/server/cache-tags";
import { UploadError, storeImage } from "@/server/uploads";
import { LIMITS } from "@/shared/limits";
import { idSchema } from "@/shared/schemas/admin-common";
import { optionalId } from "@/shared/schemas/category-admin";

const failure = (message: string, status: number) => Response.json({ message }, { status });

/**
 * One photo per request (multipart field `file`). With `productId` it is added
 * to that product's gallery (`colorId` empty = all colours); without it only
 * the stored URL is returned, for category, bundle and homepage images.
 *
 * A route handler and not a server action, so that the 1 MB action body limit
 * stays in force everywhere else.
 */
export async function POST(request: Request) {
  await requireAdmin();

  // Server actions get this check from Next.js; the session cookie is also SameSite=Lax.
  const site = request.headers.get("sec-fetch-site");
  if (site !== null && site !== "same-origin") return failure("Zahtjev je odbijen.", 403);

  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > LIMITS.UPLOAD_MAX_BYTES + 64 * 1024) {
    return failure("Fotografija je prevelika (najviše 4 MB).", 413);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return failure("Neispravan zahtjev.", 400);
  }
  const file = form.get("file");
  if (!(file instanceof Blob)) return failure("Odaberite fotografiju.", 400);

  const productField = form.get("productId");
  try {
    if (productField === null) return Response.json(await storeImage(file), { status: 201 });

    const productId = idSchema.safeParse(productField);
    const colorId = optionalId.safeParse(form.get("colorId") ?? "");
    if (!productId.success || !colorId.success) return failure("Neispravan zahtjev.", 400);
    const image = await addProductImage(productId.data, colorId.data, file);
    revalidateTag(CACHE_TAGS.products, { expire: 0 });
    revalidateTag(productTag(productId.data), { expire: 0 });
    return Response.json(image, { status: 201 });
  } catch (error) {
    if (error instanceof UploadError) return failure(error.message, error.status);
    const known = describeError(error);
    if (known) return failure(known.message, 409);
    console.error("Upload failed:", error);
    return failure("Fotografija nije sačuvana. Pokušajte ponovo.", 500);
  }
}
