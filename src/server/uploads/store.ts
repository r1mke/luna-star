import { randomUUID } from "node:crypto";

import { LIMITS } from "@/shared/limits";

import { readImageInfo, type ImageInfo } from "./image-info";
import { UploadError, type ImageStorage } from "./types";

export type StoredImage = { url: string; width: number; height: number };

export const UPLOAD_MESSAGES = {
  unconfigured:
    "Upload fotografija nije podešen. Dodajte Cloudinary podatke (CLOUDINARY_*) u postavke servera.",
  missing: "Odaberite fotografiju.",
  tooBig: "Fotografija je prevelika (najviše 4 MB).",
  badType: "Fajl nije ispravna fotografija. Podržani su JPEG, PNG, WebP i AVIF.",
  tooManyPixels: `Fotografija je prevelika (najviše ${LIMITS.UPLOAD_MAX_SIDE} piksela po stranici).`,
} as const;

/** Size, real type (magic bytes) and dimensions; throws UploadError. */
export function validateImage(bytes: Uint8Array): ImageInfo {
  if (bytes.length === 0) throw new UploadError(UPLOAD_MESSAGES.missing);
  if (bytes.length > LIMITS.UPLOAD_MAX_BYTES) throw new UploadError(UPLOAD_MESSAGES.tooBig, 413);
  const info = readImageInfo(bytes);
  if (!info) throw new UploadError(UPLOAD_MESSAGES.badType);
  if (Math.max(info.width, info.height) > LIMITS.UPLOAD_MAX_SIDE) {
    throw new UploadError(UPLOAD_MESSAGES.tooManyPixels);
  }
  return info;
}

/** Validates and stores one image under a random server-generated name. */
export async function storeImageIn(file: Blob, storage: ImageStorage): Promise<StoredImage> {
  // Checked before reading the body into memory a second time.
  if (file.size > LIMITS.UPLOAD_MAX_BYTES) throw new UploadError(UPLOAD_MESSAGES.tooBig, 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const info = validateImage(bytes);
  const url = await storage.save(randomUUID(), bytes, info);
  return { url, width: info.width, height: info.height };
}
