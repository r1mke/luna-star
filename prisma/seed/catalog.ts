/**
 * Test catalog (dev/preview): 11 products from test-assets/products/manifest.json
 * with images in public/test-products/, variants with deterministic stock,
 * three discounts and one bundle. Create-if-missing only.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { PrismaClient } from "../../src/generated/prisma/client";
import { SIZE_SYSTEMS, type SizeSystemKey } from "./base";
import { jpegSize } from "./jpeg-size";

type ManifestProduct = {
  id: string;
  name: string;
  category: string;
  price_km: number;
  variants: { color: string; file: string }[];
};

type ProductSeed = {
  slug: string;
  name: string;
  categorySlug: string;
  sizeSystem: SizeSystemKey;
  /** feninga */
  price: number;
  skuPrefix: string;
  description: string;
  composition: string;
  care: string;
  featured?: boolean;
  isNew?: boolean;
};

const CARE_COTTON = "Prati na 30 °C, naopako. Ne sušiti u mašini. Peglati na srednjoj temperaturi.";
const CARE_KNIT = "Ručno pranje ili program za vunu na 30 °C. Sušiti položeno. Ne izbjeljivati.";
const CARE_DENIM = "Prati na 30 °C, naopako, s tamnim bojama. Ne izbjeljivati.";

/** Keyed by manifest id. Prices and names follow the shop's price range. */
const PRODUCTS: Record<string, ProductSeed> = {
  "m-majica-basic": {
    slug: "basic-pamucna-majica",
    name: "Basic pamučna majica",
    categorySlug: "muskarci-majice",
    sizeSystem: "clothing",
    price: 1990,
    skuPrefix: "MMAJ",
    description:
      "Klasična muška majica kratkih rukava od mekanog pamuka. Ravan kroj i okrugli izrez – osnovni komad koji se slaže uz farmerke, trenerku ili sako.",
    composition: "100% pamuk",
    care: CARE_COTTON,
  },
  "m-majica-oversize": {
    slug: "oversize-majica",
    name: "Oversize majica",
    categorySlug: "muskarci-majice",
    sizeSystem: "clothing",
    price: 2490,
    skuPrefix: "MOVS",
    description:
      "Opuštena majica širokog kroja sa spuštenim ramenima. Deblji pamučni materijal drži oblik i nakon pranja.",
    composition: "100% pamuk",
    care: CARE_COTTON,
    isNew: true,
  },
  "m-dukserica-kapuljaca": {
    slug: "dukserica-s-kapuljacom",
    name: "Dukserica s kapuljačom",
    categorySlug: "muskarci-dukserice",
    sizeSystem: "clothing",
    price: 4990,
    skuPrefix: "MDUK",
    description:
      "Topla muška dukserica s kapuljačom i prednjim džepom. Unutrašnjost je mekano počešljana, idealna za hladnije dane.",
    composition: "80% pamuk, 20% poliester",
    care: CARE_COTTON,
    featured: true,
  },
  "z-dukserica": {
    slug: "dukserica-okruglog-izreza",
    name: "Dukserica okruglog izreza",
    categorySlug: "zene-dukserice-i-dzemperi",
    sizeSystem: "clothing",
    price: 3990,
    skuPrefix: "ZDUK",
    description:
      "Ženska dukserica okruglog izreza u nježnim bojama. Lagano opušten kroj, rebrasti rubovi na rukavima i struku.",
    composition: "70% pamuk, 30% poliester",
    care: CARE_COTTON,
    featured: true,
  },
  "z-dzemper-pleteni": {
    slug: "pleteni-dzemper",
    name: "Pleteni džemper",
    categorySlug: "zene-dukserice-i-dzemperi",
    sizeSystem: "clothing",
    price: 4490,
    skuPrefix: "ZDZE",
    description:
      "Mekani pleteni džemper krupnijeg pletiva u toplim jesenskim tonovima. Lijepo izgleda uz farmerke i suknje.",
    composition: "50% akril, 30% poliamid, 20% vuna",
    care: CARE_KNIT,
    isNew: true,
  },
  "z-haljina-midi": {
    slug: "midi-haljina-na-bretele",
    name: "Midi haljina na bretele",
    categorySlug: "zene-haljine",
    sizeSystem: "clothing",
    price: 5490,
    skuPrefix: "ZHAL",
    description:
      "Elegantna midi haljina na tanke bretele sa srcolikim izrezom. Za svečane prilike, ali i ljetne večeri u gradu.",
    composition: "95% viskoza, 5% elastin",
    care: "Prati ručno na 30 °C. Ne cijediti. Peglati na niskoj temperaturi s unutrašnje strane.",
    featured: true,
  },
  "d-bodi": {
    slug: "bebi-bodi-kratkih-rukava",
    name: "Bebi bodi kratkih rukava",
    categorySlug: "djeca-bebe",
    sizeSystem: "babies",
    price: 1490,
    skuPrefix: "DBOD",
    description:
      "Mekani pamučni bodi kratkih rukava s drukerima, nježan prema bebinoj koži. Lako se oblači i presvlači.",
    composition: "100% pamuk",
    care: "Prati na 40 °C. Ne izbjeljivati.",
    isNew: true,
  },
  "d-majica": {
    slug: "djecija-pamucna-majica",
    name: "Dječija pamučna majica",
    categorySlug: "djeca-djecaci",
    sizeSystem: "kids",
    price: 1290,
    skuPrefix: "DMAJ",
    description:
      "Udobna dječija majica od pamuka za vrtić, školu i igru. Veseli tonovi i čvrsti šavovi.",
    composition: "100% pamuk",
    care: "Prati na 40 °C, naopako.",
  },
  "m-farmerke-slim": {
    slug: "slim-fit-farmerke",
    name: "Slim fit farmerke",
    categorySlug: "muskarci-farmerke-i-hlace",
    sizeSystem: "clothing",
    price: 5990,
    skuPrefix: "MFAR",
    description:
      "Muške farmerke uskog kroja od rastezljivog trapera. Pet džepova, zatvaranje na dugme i patent.",
    composition: "98% pamuk, 2% elastin",
    care: CARE_DENIM,
    isNew: true,
  },
  "z-jakna-traper": {
    slug: "zenska-traper-jakna",
    name: "Ženska traper jakna",
    categorySlug: "zene-jakne",
    sizeSystem: "clothing",
    price: 6990,
    skuPrefix: "ZJAK",
    description:
      "Klasična ženska traper jakna svijetlije plave boje, s dugmadima i džepovima na grudima. Komad za proljeće i jesen.",
    composition: "100% pamuk",
    care: CARE_DENIM,
    featured: true,
  },
  "m-jakna-traper": {
    slug: "muska-traper-jakna",
    name: "Muška traper jakna",
    categorySlug: "muskarci-jakne",
    sizeSystem: "clothing",
    price: 7990,
    skuPrefix: "MJAK",
    description: "Muška traper jakna tamnoplave boje, ravnog kroja, s metalnim dugmadima.",
    composition: "100% pamuk",
    care: CARE_DENIM,
  },
};

/** Short SKU codes per color (unique within the catalog). */
const COLOR_CODES: Record<string, string> = {
  Bijela: "BIJ",
  Crna: "CRN",
  Siva: "SIV",
  Bež: "BEZ",
  Krem: "KRE",
  Teget: "TEG",
  Tamnoplava: "TPL",
  "Kraljevsko plava": "KPL",
  Plava: "PLA",
  Svijetloplava: "SPL",
  "Baby plava": "BPL",
  Bordo: "BOR",
  "Puder roza": "PUD",
  "Baby roza": "BRO",
  Rđasta: "RDJ",
  Senf: "SEN",
  Žuta: "ZUT",
  Narandžasta: "NAR",
  Maslinasta: "MAS",
  Tamnozelena: "TZE",
  Smaragdna: "SMA",
  Mint: "MIN",
};

/** "2–3 god." → "2-3", "0–3 mj." → "0-3M", "M" → "M". */
export function sizeCode(label: string): string {
  const compact = label.replace(/–/g, "-").replace(/\s/g, "");
  if (compact.endsWith("mj.")) return `${compact.slice(0, -3)}M`;
  if (compact.endsWith("god.")) return compact.slice(0, -4);
  return compact;
}

/** Deterministic pseudo-random stock 0–8 from the SKU (FNV-1a). */
export function seedStock(sku: string): number {
  let hash = 0x811c9dc5;
  for (const char of sku) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash % 9;
}

export const TUESDAY_DISCOUNT_LABEL = "Akcija utorkom";

function readManifest(root: string): ManifestProduct[] {
  const file = path.join(root, "test-assets", "products", "manifest.json");
  return JSON.parse(readFileSync(file, "utf8")) as ManifestProduct[];
}

export async function seedCatalog(db: PrismaClient, root: string, now = new Date()): Promise<void> {
  const manifest = readManifest(root);
  const colors = new Map((await db.color.findMany()).map((c) => [c.name, c.id]));
  const systems = new Map(
    (await db.sizeSystem.findMany({ include: { sizes: { orderBy: { position: "asc" } } } })).map(
      (s) => [s.name, s],
    ),
  );
  const categories = new Map((await db.category.findMany()).map((c) => [c.slug, c.id]));
  const productIds = new Map<string, string>();

  for (const entry of manifest) {
    const def = PRODUCTS[entry.id];
    if (!def) throw new Error(`No seed definition for manifest product "${entry.id}"`);
    const system = systems.get(SIZE_SYSTEMS[def.sizeSystem].name);
    const categoryId = categories.get(def.categorySlug);
    if (!system || !categoryId)
      throw new Error(`Base data missing for "${entry.id}" – run base seed first`);

    const product = await db.product.upsert({
      where: { slug: def.slug },
      create: {
        slug: def.slug,
        name: def.name,
        description: def.description,
        composition: def.composition,
        careInstructions: def.care,
        categoryId,
        sizeSystemId: system.id,
        basePrice: def.price,
        status: "PUBLISHED",
        publishedAt: now,
        isFeatured: def.featured ?? false,
        isNew: def.isNew ?? false,
      },
      update: {},
    });
    productIds.set(entry.id, product.id);

    const hasImages = (await db.productImage.count({ where: { productId: product.id } })) > 0;

    for (const [position, variant] of entry.variants.entries()) {
      const colorId = colors.get(variant.color);
      const colorCode = COLOR_CODES[variant.color];
      if (!colorId || !colorCode) throw new Error(`Unknown color "${variant.color}" in manifest`);

      await db.productColor.upsert({
        where: { productId_colorId: { productId: product.id, colorId } },
        create: { productId: product.id, colorId, position },
        update: {},
      });

      if (!hasImages) {
        const relative = `test-products/${entry.id}/${variant.file}`;
        const file = path.join(root, "public", relative);
        if (!existsSync(file)) throw new Error(`Missing image ${file}`);
        const { width, height } = jpegSize(file);
        await db.productImage.create({
          data: {
            productId: product.id,
            colorId,
            url: `/${relative}`,
            alt: `${def.name} – ${variant.color.toLowerCase()}`,
            width,
            height,
            position,
          },
        });
      }

      for (const size of system.sizes) {
        const sku = `${def.skuPrefix}-${colorCode}-${sizeCode(size.label)}`;
        const exists = await db.variant.findUnique({ where: { sku }, select: { id: true } });
        if (exists) continue;
        const stock = seedStock(sku);
        await db.variant.create({
          data: {
            productId: product.id,
            colorId,
            sizeId: size.id,
            sku,
            stock,
            stockMovements:
              stock > 0
                ? { create: { delta: stock, reason: "SEED", note: "Početno stanje (seed)" } }
                : undefined,
          },
        });
      }
    }
  }

  await seedDiscounts(db, categories, productIds, now);
  await seedBundle(db, productIds);
}

async function seedDiscounts(
  db: PrismaClient,
  categories: Map<string, string>,
  products: Map<string, string>,
  now: Date,
): Promise<void> {
  const ensure = async (label: string, create: () => Promise<unknown>) => {
    if ((await db.discount.count({ where: { label } })) === 0) await create();
  };

  await ensure(TUESDAY_DISCOUNT_LABEL, () =>
    db.discount.create({
      data: {
        label: TUESDAY_DISCOUNT_LABEL,
        kind: "WEEKLY",
        valueType: "PERCENT",
        value: 30,
        scope: "CATEGORIES",
        weekdays: [2],
        categories: { create: { categoryId: categories.get("zene-dukserice-i-dzemperi")! } },
      },
    }),
  );

  const endsAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  await ensure("Muške majice −20%", () =>
    db.discount.create({
      data: {
        label: "Muške majice −20%",
        kind: "CAMPAIGN",
        valueType: "PERCENT",
        value: 20,
        scope: "CATEGORIES",
        startsAt: now,
        endsAt,
        categories: { create: { categoryId: categories.get("muskarci-majice")! } },
      },
    }),
  );

  await ensure("Haljina −10 KM", () =>
    db.discount.create({
      data: {
        label: "Haljina −10 KM",
        kind: "CAMPAIGN",
        valueType: "FIXED",
        value: 1000,
        scope: "PRODUCTS",
        products: { create: { productId: products.get("z-haljina-midi")! } },
      },
    }),
  );
}

async function seedBundle(db: PrismaClient, products: Map<string, string>): Promise<void> {
  const slug = "kompletiraj-izgled";
  if (await db.bundle.findUnique({ where: { slug }, select: { id: true } })) return;
  // Dukserica 39,90 + traper jakna 69,90 = 109,80 KM → komplet 95,00 KM
  await db.bundle.create({
    data: {
      slug,
      name: "Kompletiraj izgled",
      description: "Ženska dukserica i traper jakna zajedno po povoljnijoj cijeni.",
      price: 9500,
      imageUrl: "/test-products/z-jakna-traper/plava.jpg",
      items: {
        create: [
          { productId: products.get("z-dukserica")!, quantity: 1 },
          { productId: products.get("z-jakna-traper")!, quantity: 1 },
        ],
      },
    },
  });
}
