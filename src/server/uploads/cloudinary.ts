import { createHash } from "node:crypto";

import { UploadError, type ImageStorage } from "./types";

export type CloudinaryConfig = { cloudName: string; apiKey: string; apiSecret: string };

const FOLDER = "mavi-star";
const TIMEOUT_MS = 30_000;

/** Cloudinary request signature: SHA-1 of the sorted parameters followed by the API secret. */
export function signCloudinaryParams(params: Record<string, string>, apiSecret: string): string {
  const payload = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return createHash("sha1").update(`${payload}${apiSecret}`).digest("hex");
}

/** "https://res.cloudinary.com/<cloud>/image/upload/v1/mavi-star/abc.jpg" → "mavi-star/abc". */
export function cloudinaryPublicId(url: string, cloudName: string): string | null {
  const prefix = `https://res.cloudinary.com/${cloudName}/image/upload/`;
  if (!url.startsWith(prefix)) return null;
  const match = /^(?:v\d+\/)?(mavi-star\/[A-Za-z0-9_-]+)\.[a-z0-9]+$/.exec(
    url.slice(prefix.length),
  );
  return match?.[1] ?? null;
}

/** Signed uploads from our server; the API secret never reaches the browser. */
export function cloudinaryStorage(
  config: CloudinaryConfig,
  fetchFn: typeof fetch = fetch,
  now: () => number = Date.now,
): ImageStorage {
  async function call(endpoint: "upload" | "destroy", params: Record<string, string>, file?: Blob) {
    const signed: Record<string, string> = {
      ...params,
      timestamp: String(Math.floor(now() / 1000)),
    };
    const body = new FormData();
    for (const [key, value] of Object.entries(signed)) body.set(key, value);
    body.set("api_key", config.apiKey);
    body.set("signature", signCloudinaryParams(signed, config.apiSecret));
    if (file) body.set("file", file, "image");
    const response = await fetchFn(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/image/${endpoint}`,
      { method: "POST", body, signal: AbortSignal.timeout(TIMEOUT_MS) },
    );
    if (!response.ok) throw new Error(`Cloudinary ${endpoint} failed with ${response.status}`);
    return (await response.json()) as { secure_url?: unknown };
  }

  return {
    async save(name, bytes, info) {
      try {
        const file = new Blob([new Uint8Array(bytes)], { type: info.mime });
        const result = await call("upload", { public_id: `${FOLDER}/${name}` }, file);
        const url = result.secure_url;
        if (typeof url !== "string" || cloudinaryPublicId(url, config.cloudName) === null) {
          throw new Error("Cloudinary returned an unexpected URL");
        }
        return url;
      } catch (error) {
        // Status/type only: never log the signed request.
        console.error("Image upload failed:", error instanceof Error ? error.message : "unknown");
        throw new UploadError(
          "Fotografija nije poslana. Pokušajte ponovo za nekoliko minuta.",
          502,
        );
      }
    },
    async remove(url) {
      const publicId = cloudinaryPublicId(url, config.cloudName);
      if (publicId) await call("destroy", { public_id: publicId, invalidate: "true" });
    },
  };
}
