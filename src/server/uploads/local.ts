import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

import type { ImageStorage } from "./types";

/** Git-ignored folder in the project root; served by src/app/api/uploads/[file]/route.ts. */
const uploadsDir = () => path.join(/* turbopackIgnore: true */ process.cwd(), ".uploads");
const URL_PREFIX = "/api/uploads/";
/** Only names we generate ourselves: no dots or slashes that could leave the folder. */
const FILE_PATTERN = /^[a-f0-9-]{36}\.(jpg|png|webp|avif)$/;

const MIME: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
};

/** Development/E2E storage on the local disk. Never active on Vercel (see `storageKind`). */
export function localStorage(dir: string = uploadsDir()): ImageStorage {
  return {
    async save(name, bytes, info) {
      await mkdir(dir, { recursive: true });
      const file = `${name}.${info.ext}`;
      await writeFile(path.join(/* turbopackIgnore: true */ dir, file), bytes, { flag: "wx" });
      return `${URL_PREFIX}${file}`;
    },
    async remove(url) {
      const file = url.startsWith(URL_PREFIX) ? url.slice(URL_PREFIX.length) : "";
      if (!FILE_PATTERN.test(file)) return;
      await unlink(path.join(/* turbopackIgnore: true */ dir, file)).catch(() => {});
    },
  };
}

export async function readLocalImage(
  file: string,
  dir: string = uploadsDir(),
): Promise<{ bytes: Buffer; mime: string } | null> {
  const ext = FILE_PATTERN.exec(file)?.[1];
  if (!ext) return null;
  try {
    const bytes = await readFile(path.join(/* turbopackIgnore: true */ dir, file));
    return { bytes, mime: MIME[ext]! };
  } catch {
    return null;
  }
}
