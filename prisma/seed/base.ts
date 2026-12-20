/**
 * Base data every environment needs (also production): size systems, the
 * category tree, colors, cities, settings, banned words and e-mail templates.
 *
 * Create-if-missing only: existing rows (possibly edited in the admin) are
 * never updated, so re-running the seed is safe.
 */
import type { PrismaClient } from "../../src/generated/prisma/client";
import { SETTING_KEYS } from "../../src/server/settings-keys";
import { CITIES, KAKANJ } from "./cities";
import { EMAIL_TEMPLATES } from "./email-templates";

export const SIZE_SYSTEMS = {
  clothing: { name: "Odjeća S–XXL", sizes: ["S", "M", "L", "XL", "XXL"] },
  sets: { name: "Kompleti 1–3", sizes: ["1", "2", "3"] },
  shoesWomen: { name: "Obuća žene 36–41", sizes: ["36", "37", "38", "39", "40", "41"] },
  shoesMen: {
    name: "Obuća muškarci 39–46",
    sizes: ["39", "40", "41", "42", "43", "44", "45", "46"],
  },
  kids: {
    name: "Djeca po uzrastu",
    sizes: [
      "2–3 god.",
      "3–4 god.",
      "4–5 god.",
      "5–6 god.",
      "6–7 god.",
      "7–8 god.",
      "8–9 god.",
      "9–10 god.",
      "10–11 god.",
      "11–12 god.",
      "12–13 god.",
    ],
  },
  babies: {
    name: "Bebe po mjesecima",
    sizes: ["0–3 mj.", "3–6 mj.", "6–9 mj.", "9–12 mj.", "12–18 mj.", "18–24 mj."],
  },
  /** Bags, perfumes, accessories: one size "UNI", so every variant has a size. */
  none: { name: "Bez veličine", sizes: ["UNI"] },
} as const;

export type SizeSystemKey = keyof typeof SIZE_SYSTEMS;

type CategorySeed = {
  slug: string;
  name: string;
  sizeSystem?: SizeSystemKey;
  exchangeable?: boolean;
  description?: string;
  children?: CategorySeed[];
};

export const CATEGORY_TREE: CategorySeed[] = [
  {
    slug: "zene",
    name: "Žene",
    sizeSystem: "clothing",
    description:
      "Ženska odjeća u Mavi Staru: haljine, majice, dukserice, jakne i farmerke za svaki dan. Dostava na području cijele BiH, plaćanje pouzećem.",
    children: [
      { slug: "zene-haljine", name: "Haljine" },
      { slug: "zene-majice-i-topovi", name: "Majice i topovi" },
      { slug: "zene-dukserice-i-dzemperi", name: "Dukserice i džemperi" },
      { slug: "zene-jakne", name: "Jakne" },
      { slug: "zene-hlace-i-farmerke", name: "Hlače i farmerke" },
      { slug: "zene-kompleti", name: "Kompleti", sizeSystem: "sets" },
      { slug: "zene-donji-ves", name: "Donji veš", exchangeable: false },
    ],
  },
  {
    slug: "muskarci",
    name: "Muškarci",
    sizeSystem: "clothing",
    description:
      "Muška odjeća u Mavi Staru: majice, dukserice, jakne i farmerke. Dostava na području cijele BiH, plaćanje pouzećem.",
    children: [
      { slug: "muskarci-majice", name: "Majice" },
      { slug: "muskarci-dukserice", name: "Dukserice" },
      { slug: "muskarci-jakne", name: "Jakne" },
      { slug: "muskarci-farmerke-i-hlace", name: "Farmerke i hlače" },
    ],
  },
  {
    slug: "djeca",
    name: "Djeca",
    sizeSystem: "kids",
    description: "Dječija odjeća za bebe, djevojčice i dječake, po uzrastu.",
    children: [
      { slug: "djeca-bebe", name: "Bebe", sizeSystem: "babies" },
      { slug: "djeca-djevojcice", name: "Djevojčice" },
      { slug: "djeca-djecaci", name: "Dječaci" },
    ],
  },
  {
    slug: "obuca",
    name: "Obuća",
    description: "Ženska i muška obuća.",
    children: [
      { slug: "obuca-zenska", name: "Ženska", sizeSystem: "shoesWomen" },
      { slug: "obuca-muska", name: "Muška", sizeSystem: "shoesMen" },
    ],
  },
  { slug: "torbe", name: "Torbe", sizeSystem: "none", description: "Ženske torbe i novčanici." },
  {
    slug: "aksesoari-i-parfemi",
    name: "Aksesoari i parfemi",
    sizeSystem: "none",
    description: "Aksesoari i parfemi za poklon ili za sebe.",
  },
];

/** Colors used by the test catalog. Name → hex. */
export const COLORS: Record<string, string> = {
  Bijela: "#FFFFFF",
  Crna: "#2A2A2C",
  Siva: "#8E9196",
  Bež: "#CDB894",
  Krem: "#E3D6BC",
  Teget: "#1F2D4F",
  Tamnoplava: "#243B63",
  "Kraljevsko plava": "#2E4C8A",
  Plava: "#7FA6D6",
  Svijetloplava: "#A9C1DA",
  "Baby plava": "#BBD3EA",
  Bordo: "#7A2333",
  "Puder roza": "#D9AFA6",
  "Baby roza": "#EEC1C8",
  Rđasta: "#9C4A2B",
  Senf: "#C9A040",
  Žuta: "#F1DC8C",
  Narandžasta: "#F0A36B",
  Maslinasta: "#5E6B3A",
  Tamnozelena: "#36533F",
  Smaragdna: "#1F6B57",
  Mint: "#A8D8C4",
};

export const SETTINGS: Record<string, string> = {
  [SETTING_KEYS.shippingKakanjFee]: "0",
  [SETTING_KEYS.shippingBihFee]: "1000",
  [SETTING_KEYS.shippingFreeThreshold]: "",
  [SETTING_KEYS.shippingCourierName]: "EuroExpress",
  [SETTING_KEYS.shippingTrackingUrl]: "",
  [SETTING_KEYS.stockLowThreshold]: "3",
  [SETTING_KEYS.exchangeWindowDays]: "14",
  [SETTING_KEYS.shopName]: "Mavi Star",
  [SETTING_KEYS.shopStreet]: "Branilaca bb, Sunce 2 (nove zgrade ispod zgrade Elektroprivrede)",
  [SETTING_KEYS.shopPostalCode]: "72240",
  [SETTING_KEYS.shopCity]: "Kakanj",
  [SETTING_KEYS.shopPhone]: "062 888 929",
  [SETTING_KEYS.shopHours]: "Pon–sub: 09–19 h",
  [SETTING_KEYS.notificationsAdminEmail]: "",
};

export const BANNED_WORDS = [
  "guess",
  "prada",
  "gucci",
  "louis vuitton",
  "lv",
  "nike",
  "adidas",
  "zara",
  "michael kors",
  "chanel",
  "dior",
  "versace",
  "armani",
  "lacoste",
  "tommy hilfiger",
  "calvin klein",
  "ralph lauren",
  "puma",
  "fendi",
  "balenciaga",
];

export async function seedBase(db: PrismaClient): Promise<void> {
  // Size systems + sizes
  const systemIds = new Map<SizeSystemKey, string>();
  for (const [index, [key, def]] of Object.entries(SIZE_SYSTEMS).entries()) {
    const system = await db.sizeSystem.upsert({
      where: { name: def.name },
      create: { name: def.name, position: index },
      update: {},
    });
    systemIds.set(key as SizeSystemKey, system.id);
    for (const [position, label] of def.sizes.entries()) {
      await db.size.upsert({
        where: { systemId_label: { systemId: system.id, label } },
        create: { systemId: system.id, label, position },
        update: {},
      });
    }
  }

  // Category tree (children inherit the parent's size system unless overridden)
  const createCategory = async (
    node: CategorySeed,
    position: number,
    parentId: string | null,
    inherited: SizeSystemKey | undefined,
  ) => {
    const system = node.sizeSystem ?? inherited;
    const category = await db.category.upsert({
      where: { slug: node.slug },
      create: {
        slug: node.slug,
        name: node.name,
        parentId,
        position,
        description: node.description,
        exchangeable: node.exchangeable ?? true,
        sizeSystemId: system ? systemIds.get(system) : undefined,
      },
      update: {},
    });
    for (const [i, child] of (node.children ?? []).entries()) {
      await createCategory(child, i, category.id, system);
    }
  };
  for (const [i, node] of CATEGORY_TREE.entries()) await createCategory(node, i, null, undefined);

  // Colors
  for (const [position, [name, hex]] of Object.entries(COLORS).entries()) {
    await db.color.upsert({ where: { name }, create: { name, hex, position }, update: {} });
  }

  // Cities (unique name + postal code)
  await db.city.createMany({
    data: CITIES.map((c) => ({
      ...c,
      zone: c.name === KAKANJ.name && c.postalCode === KAKANJ.postalCode ? "KAKANJ" : "BIH",
    })),
    skipDuplicates: true,
  });

  // Settings, banned words, e-mail templates
  await db.setting.createMany({
    data: Object.entries(SETTINGS).map(([key, value]) => ({ key, value })),
    skipDuplicates: true,
  });
  await db.bannedWord.createMany({
    data: BANNED_WORDS.map((word) => ({ word })),
    skipDuplicates: true,
  });
  await db.emailTemplate.createMany({ data: [...EMAIL_TEMPLATES], skipDuplicates: true });
}
