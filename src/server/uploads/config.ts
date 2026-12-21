/**
 * Picks the image storage from the environment (pure). Cloudinary wins when
 * all three variables are set. Local disk works in development and tests; a
 * production build needs the explicit LOCAL_UPLOADS=true opt-in (E2E, CI) and
 * is never allowed on Vercel, whose disk is read-only and temporary.
 */
export type StorageEnv = {
  NODE_ENV: "development" | "test" | "production";
  CLOUDINARY_CLOUD_NAME?: string;
  CLOUDINARY_API_KEY?: string;
  CLOUDINARY_API_SECRET?: string;
  LOCAL_UPLOADS?: "true" | "false";
  VERCEL?: string;
};

export type StorageKind = "cloudinary" | "local" | "unconfigured";

export function storageKind(env: StorageEnv): StorageKind {
  if (env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET) {
    return "cloudinary";
  }
  if (env.VERCEL) return "unconfigured";
  if (env.NODE_ENV !== "production") return "local";
  return env.LOCAL_UPLOADS === "true" ? "local" : "unconfigured";
}
