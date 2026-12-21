import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LIMITS } from "@/shared/limits";

import { cloudinaryPublicId, cloudinaryStorage, signCloudinaryParams } from "./cloudinary";
import { storageKind } from "./config";
import { readImageInfo } from "./image-info";
import { localStorage, readLocalImage } from "./local";
import { storeImageIn, validateImage } from "./store";

const text = (s: string) => [...s].map((c) => c.charCodeAt(0));
const be32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];

function png(width: number, height: number): Uint8Array {
  return new Uint8Array([
    ...[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    ...be32(13),
    ...text("IHDR"),
    ...be32(width),
    ...be32(height),
    ...[8, 2, 0, 0, 0, 0, 0, 0, 0],
  ]);
}
const jpeg = (width: number, height: number) =>
  new Uint8Array([
    ...[0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00],
    ...[0xff, 0xc4, 0x00, 0x03, 0x00], // DHT: must not be mistaken for a frame
    ...[0xff, 0xc2, 0x00, 0x11, 0x08],
    ...[height >> 8, height & 255, width >> 8, width & 255, 3, 0, 0, 0, 0, 0, 0],
  ]);
const webp = (kind: string, body: number[]) =>
  new Uint8Array([
    ...text("RIFF"),
    ...[0, 0, 0, 0],
    ...text("WEBP"),
    ...text(kind),
    ...[0, 0, 0, 0],
    ...body,
  ]);
const ispe = (w: number, h: number) => [
  ...be32(20),
  ...text("ispe"),
  ...be32(0),
  ...be32(w),
  ...be32(h),
];
const avif = new Uint8Array([
  ...be32(24),
  ...text("ftypavif"),
  ...be32(0),
  ...text("mif1miaf"),
  ...ispe(160, 120),
  ...ispe(1600, 1200),
  ...new Array<number>(24).fill(0),
]);

describe("readImageInfo", () => {
  it("reads real JPEG files", async () => {
    const file = await readFile("public/test-products/z-haljina-midi/crna.jpg");
    const info = readImageInfo(file);
    expect(info).toMatchObject({ mime: "image/jpeg", ext: "jpg" });
    expect(info!.width).toBeGreaterThan(100);
  });
  it.each([
    ["png", png(640, 480), 640, 480],
    ["jpg", jpeg(1200, 1600), 1200, 1600],
    ["webp", webp("VP8 ", [0, 0, 0, 0x9d, 0x01, 0x2a, 0x80, 0x02, 0xe0, 0x01]), 640, 480],
    ["webp", webp("VP8L", [0x2f, 0x7f, 0xc2, 0x77, 0x00]), 640, 480],
    ["webp", webp("VP8X", [0, 0, 0, 0, 0x7f, 0x02, 0x00, 0xdf, 0x01, 0x00]), 640, 480],
    ["avif", avif, 1600, 1200],
  ])("%s dimensions", (ext, bytes, width, height) => {
    expect(readImageInfo(bytes)).toMatchObject({ ext, width, height });
  });
  it.each([
    ["svg", "<svg xmlns='http://www.w3.org/2000/svg'><script/></svg>"],
    ["html", "<html><script>alert(1)</script></html>"],
    ["gif", "GIF89a\x01\x00\x01\x00"],
    ["truncated jpeg", "\xff\xd8\xff"],
    ["mp4", "\0\0\0\x18ftypisom\0\0\0\0isom"],
  ])("rejects %s", (_name, content) => {
    expect(readImageInfo(new Uint8Array(text(content)))).toBeNull();
  });
});

describe("validateImage", () => {
  it("rejects empty, oversized and huge images with Bosnian messages", () => {
    expect(() => validateImage(new Uint8Array())).toThrow("Odaberite fotografiju");
    const big = new Uint8Array(LIMITS.UPLOAD_MAX_BYTES + 1);
    big.set(png(10, 10));
    expect(() => validateImage(big)).toThrow(/najviše 4 MB/);
    expect(() => validateImage(png(9000, 10))).toThrow(/8000 piksela/);
    expect(() => validateImage(png(0, 10))).toThrow(/nije ispravna/);
  });
});

describe("storageKind", () => {
  const cloud = { CLOUDINARY_CLOUD_NAME: "x", CLOUDINARY_API_KEY: "k", CLOUDINARY_API_SECRET: "s" };
  it.each([
    ["cloudinary", { NODE_ENV: "production", VERCEL: "1", ...cloud }],
    ["cloudinary", { NODE_ENV: "development", ...cloud }],
    ["local", { NODE_ENV: "development" }],
    ["local", { NODE_ENV: "development", CLOUDINARY_CLOUD_NAME: "x" }],
    ["unconfigured", { NODE_ENV: "production" }],
    ["local", { NODE_ENV: "production", LOCAL_UPLOADS: "true" }],
    ["unconfigured", { NODE_ENV: "production", LOCAL_UPLOADS: "true", VERCEL: "1" }],
    ["unconfigured", { NODE_ENV: "development", VERCEL: "1" }],
  ] as const)("%s for %o", (kind, env) => expect(storageKind(env)).toBe(kind));
});

describe("Cloudinary storage (mocked fetch)", () => {
  const config = { cloudName: "demo", apiKey: "123", apiSecret: "abcd" };

  it("signs like the documented example", () => {
    expect(
      signCloudinaryParams(
        {
          timestamp: "1315060510",
          public_id: "sample_image",
          eager: "w_400,h_300,c_pad|w_260,h_200,c_crop",
        },
        "abcd",
      ),
    ).toBe("bfd09f95f331f558cbd1320e67aa8d488770583e");
  });

  it("uploads with a signature and never sends the secret", async () => {
    const url = "https://res.cloudinary.com/demo/image/upload/v1/mavi-star/abc.png";
    const fetchFn = vi.fn<typeof fetch>(async () => Response.json({ secure_url: url }));
    const storage = cloudinaryStorage(config, fetchFn, () => 1_700_000_000_000);
    expect(await storage.save("abc", png(2, 2), readImageInfo(png(2, 2))!)).toBe(url);

    const [endpoint, init] = fetchFn.mock.calls[0]!;
    expect(endpoint).toBe("https://api.cloudinary.com/v1_1/demo/image/upload");
    const body = init!.body as FormData;
    expect(body.get("public_id")).toBe("mavi-star/abc");
    expect(body.get("signature")).toBe(
      signCloudinaryParams({ public_id: "mavi-star/abc", timestamp: "1700000000" }, "abcd"),
    );
    expect([...body.values()]).not.toContain("abcd");
  });

  it.each([
    ["an error status", async () => new Response("no", { status: 401 })],
    ["a foreign URL", async () => Response.json({ secure_url: "https://evil.example/a.jpg" })],
    ["a network failure", async () => Promise.reject(new Error("offline"))],
  ])("reports %s as an upload error", async (_name, reply) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const storage = cloudinaryStorage(config, vi.fn<typeof fetch>(reply));
    await expect(storage.save("a", png(2, 2), readImageInfo(png(2, 2))!)).rejects.toMatchObject({
      name: "UploadError",
      status: 502,
    });
    log.mockRestore();
  });

  it("deletes only its own images", async () => {
    const fetchFn = vi.fn<typeof fetch>(async () => Response.json({ result: "ok" }));
    const storage = cloudinaryStorage(config, fetchFn);
    await storage.remove("/test-products/a.jpg");
    await storage.remove("https://res.cloudinary.com/other/image/upload/v1/mavi-star/a.jpg");
    expect(fetchFn).not.toHaveBeenCalled();
    await storage.remove("https://res.cloudinary.com/demo/image/upload/v1/mavi-star/a.jpg");
    expect((fetchFn.mock.calls[0]![1]!.body as FormData).get("public_id")).toBe("mavi-star/a");
  });

  it("extracts public ids", () => {
    const base = "https://res.cloudinary.com/demo/image/upload/";
    expect(cloudinaryPublicId(`${base}mavi-star/a-b.webp`, "demo")).toBe("mavi-star/a-b");
    expect(cloudinaryPublicId(`${base}v1/other/a.webp`, "demo")).toBeNull();
  });
});

describe("local storage", () => {
  let dir: string;
  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "mavi-uploads-"));
  });
  afterEach(() => rm(dir, { recursive: true, force: true }));

  it("stores under a generated name, serves and deletes", async () => {
    const storage = localStorage(dir);
    const file = new File([png(20, 10) as BlobPart], "../../evil.svg", { type: "image/svg+xml" });
    const stored = await storeImageIn(file, storage);
    expect(stored).toMatchObject({ width: 20, height: 10 });
    expect(stored.url).toMatch(/^\/api\/uploads\/[a-f0-9-]{36}\.png$/);

    const name = stored.url.split("/").pop()!;
    expect(await readLocalImage(name, dir)).toMatchObject({ mime: "image/png" });
    await storage.remove(stored.url);
    expect(await readdir(dir)).toEqual([]);
    expect(await readLocalImage(name, dir)).toBeNull();
  });

  it.each(["../package.json", "..%2f.env", "a.png", ""])("never serves %s", async (name) => {
    expect(await readLocalImage(name, dir)).toBeNull();
  });
});
