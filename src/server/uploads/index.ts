import "server-only";

import { env } from "@/env";

import { cloudinaryStorage } from "./cloudinary";
import { storageKind } from "./config";
import { localStorage } from "./local";
import { UPLOAD_MESSAGES, storeImageIn, type StoredImage } from "./store";
import { UploadError, type ImageStorage } from "./types";

export type { StoredImage } from "./store";
export { UploadError } from "./types";

function storage(): ImageStorage {
  switch (storageKind(env)) {
    case "cloudinary":
      return cloudinaryStorage({
        cloudName: env.CLOUDINARY_CLOUD_NAME!,
        apiKey: env.CLOUDINARY_API_KEY!,
        apiSecret: env.CLOUDINARY_API_SECRET!,
      });
    case "local":
      return localStorage();
    case "unconfigured":
      throw new UploadError(UPLOAD_MESSAGES.unconfigured, 503);
  }
}

/** Whether uploads work in this environment (the admin shows a notice when not). */
export const uploadsConfigured = (): boolean => storageKind(env) !== "unconfigured";

/** Validates and stores one image in the configured storage; throws UploadError. */
export const storeImage = async (file: Blob): Promise<StoredImage> => storeImageIn(file, storage());

/** Best effort: a leftover file is harmless, so failures are only logged. */
export async function removeStoredImage(url: string): Promise<void> {
  try {
    await storage().remove(url);
  } catch (error) {
    console.error("Image removal failed:", error instanceof Error ? error.name : typeof error);
  }
}
