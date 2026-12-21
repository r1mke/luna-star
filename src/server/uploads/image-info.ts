/**
 * Real type and dimensions of an uploaded image, read from its bytes (pure).
 * The client's file name and Content-Type are never trusted. SVG and anything
 * else that is not JPEG/PNG/WebP/AVIF returns null.
 */
export type ImageInfo = {
  mime: "image/jpeg" | "image/png" | "image/webp" | "image/avif";
  ext: "jpg" | "png" | "webp" | "avif";
  width: number;
  height: number;
};

const ascii = (b: Uint8Array, start: number, end: number) =>
  String.fromCharCode(...b.subarray(start, end));
const u16 = (b: Uint8Array, i: number) => ((b[i] ?? 0) << 8) | (b[i + 1] ?? 0);
const u32 = (b: Uint8Array, i: number) => u16(b, i) * 0x10000 + u16(b, i + 2);
const u16le = (b: Uint8Array, i: number) => ((b[i + 1] ?? 0) << 8) | (b[i] ?? 0);
const u24le = (b: Uint8Array, i: number) => u16le(b, i) + (b[i + 2] ?? 0) * 0x10000;

type Size = { width: number; height: number };

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function pngSize(b: Uint8Array): Size | null {
  if (!PNG_SIGNATURE.every((v, i) => b[i] === v) || ascii(b, 12, 16) !== "IHDR") return null;
  return { width: u32(b, 16), height: u32(b, 20) };
}

/** Walks the JPEG segments to the first start-of-frame marker. */
function jpegSize(b: Uint8Array): Size | null {
  if (b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return null;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null;
    const marker = b[i + 1]!;
    if (marker === 0xff) {
      i += 1; // fill byte
      continue;
    }
    const isFrame =
      marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isFrame) return { height: u16(b, i + 5), width: u16(b, i + 7) };
    const length = u16(b, i + 2);
    if (length < 2) return null;
    i += 2 + length;
  }
  return null;
}

function webpSize(b: Uint8Array): Size | null {
  if (ascii(b, 0, 4) !== "RIFF" || ascii(b, 8, 12) !== "WEBP") return null;
  switch (ascii(b, 12, 16)) {
    case "VP8 ":
      return { width: u16le(b, 26) & 0x3fff, height: u16le(b, 28) & 0x3fff };
    case "VP8L": {
      const bits = u16le(b, 21) + u16le(b, 23) * 0x10000;
      return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
    }
    case "VP8X":
      return { width: u24le(b, 24) + 1, height: u24le(b, 27) + 1 };
    default:
      return null;
  }
}

/** The largest `ispe` (image spatial extents) box; smaller ones are thumbnails or tiles. */
function avifSize(b: Uint8Array): Size | null {
  if (ascii(b, 4, 8) !== "ftyp") return null;
  const brands = ascii(b, 8, Math.min(u32(b, 0), 64, b.length));
  if (!/avif|avis/.test(brands)) return null;
  let best: Size | null = null;
  const end = Math.min(b.length - 20, 64 * 1024); // the header box is at the start
  for (let i = 8; i < end; i++) {
    if (b[i] !== 0x69 || ascii(b, i, i + 4) !== "ispe") continue;
    const size = { width: u32(b, i + 8), height: u32(b, i + 12) };
    if (!best || size.width * size.height > best.width * best.height) best = size;
  }
  return best;
}

export function readImageInfo(bytes: Uint8Array): ImageInfo | null {
  const readers = [
    ["image/jpeg", "jpg", jpegSize],
    ["image/png", "png", pngSize],
    ["image/webp", "webp", webpSize],
    ["image/avif", "avif", avifSize],
  ] as const;
  for (const [mime, ext, read] of readers) {
    const size = read(bytes);
    if (size && size.width > 0 && size.height > 0) return { mime, ext, ...size };
  }
  return null;
}
