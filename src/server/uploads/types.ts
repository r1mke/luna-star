import type { ImageInfo } from "./image-info";

/** Where uploaded images live. Implementations: Cloudinary (production), local disk (dev/E2E). */
export interface ImageStorage {
  /** Stores the bytes under a server-generated name and returns the public URL. */
  save(name: string, bytes: Uint8Array, info: ImageInfo): Promise<string>;
  /** Deletes an image this storage created; URLs it does not own are ignored. */
  remove(url: string): Promise<void>;
}

/** Expected upload failure with a Bosnian message for the admin. */
export class UploadError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 413 | 502 | 503 = 400,
  ) {
    super(message);
    this.name = "UploadError";
  }
}
