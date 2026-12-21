import { env } from "@/env";
import { storageKind } from "@/server/uploads/config";
import { readLocalImage } from "@/server/uploads/local";

/**
 * Serves images from the local development storage. Public like every shop
 * image; 404 whenever local storage is not the active one (always on Vercel).
 */
export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const image = storageKind(env) === "local" ? await readLocalImage(file) : null;
  if (!image) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(image.bytes), {
    headers: {
      "Content-Type": image.mime,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
