"use client";

import { LIMITS } from "@/shared/limits";

/** Longest side sent to the server; phone photos are bigger than the shop ever shows. */
const TARGET_SIDE = 2400;

export type UploadedImage = { id?: string; url: string };
export type UploadResult = { ok: true; image: UploadedImage } | { ok: false; message: string };

export const ACCEPTED_IMAGES = "image/jpeg,image/png,image/webp,image/avif";

/**
 * Downsizes big photos in the browser (faster upload, fits the 4 MB limit, and
 * re-encoding drops the phone's location data). The server validates anyway,
 * so anything the browser can't decode is sent unchanged.
 */
async function prepareImage(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, TARGET_SIDE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size <= LIMITS.UPLOAD_MAX_BYTES) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    // JPEG has no transparency; keep it for formats that may use it.
    const type = file.type === "image/jpeg" ? "image/jpeg" : "image/webp";
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.9));
    return blob ?? file;
  } catch {
    return file;
  }
}

/** Uploads one photo; with `productId` it is also added to that product's gallery. */
export async function uploadImage(
  file: File,
  target?: { productId: string; colorId: string | null },
): Promise<UploadResult> {
  const body = new FormData();
  body.set("file", await prepareImage(file), "image");
  if (target) {
    body.set("productId", target.productId);
    body.set("colorId", target.colorId ?? "");
  }
  try {
    const response = await fetch("/admin/proizvodi/upload", {
      method: "POST",
      body,
      redirect: "manual",
    });
    if (response.type === "opaqueredirect") {
      return { ok: false, message: "Prijava je istekla. Prijavite se ponovo." };
    }
    const data = (await response.json().catch(() => null)) as
      (UploadedImage & { message?: string }) | null;
    if (response.ok && data) return { ok: true, image: data };
    return {
      ok: false,
      message:
        data?.message ??
        (response.status === 413
          ? "Fotografija je prevelika (najviše 4 MB)."
          : "Fotografija nije poslana. Pokušajte ponovo."),
    };
  } catch {
    return { ok: false, message: "Fotografija nije poslana. Provjerite internet vezu." };
  }
}
