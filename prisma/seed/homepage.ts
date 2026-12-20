/**
 * Default homepage layout (docs §11.2). Created only when there are no
 * sections yet, so the admin's arrangement is never overwritten.
 * `config` shapes are validated by zod in the app (phase 2/4).
 */
import type { PrismaClient } from "../../src/generated/prisma/client";
import { TUESDAY_DISCOUNT_LABEL } from "./catalog";

export async function seedHomepage(db: PrismaClient): Promise<void> {
  if ((await db.homepageSection.count()) > 0) return;

  const tuesday = await db.discount.findFirst({
    where: { label: TUESDAY_DISCOUNT_LABEL },
    select: { id: true },
  });

  const sections = [
    {
      type: "PROMO_BAR" as const,
      config: {
        messages: [
          "Besplatna dostava u Kakanju",
          "Dostava na području cijele BiH 10 KM",
          "Plaćanje pouzećem · zamjena u roku od 14 dana",
        ],
      },
    },
    {
      type: "HERO" as const,
      config: {
        slides: [
          {
            title: "Nova kolekcija",
            subtitle: "Udobni komadi za cijelu porodicu",
            ctaLabel: "Pogledaj novo",
            ctaHref: "/novo",
            imageDesktop: "/test-products/z-haljina-midi/smaragdna.jpg",
            imageMobile: "/test-products/z-haljina-midi/smaragdna.jpg",
          },
        ],
      },
    },
    {
      type: "CATEGORIES" as const,
      title: "Kategorije",
      config: { categorySlugs: ["zene", "muskarci", "djeca"] },
    },
    { type: "PRODUCT_GRID" as const, title: "Novo", config: { source: "new", limit: 8 } },
    {
      type: "PROMO_BANNER" as const,
      title: "Akcija utorkom −30%",
      // Visible only while the linked discount is active (Tuesdays).
      discountId: tuesday?.id,
      enabled: tuesday !== null,
      config: {
        text: "Svakog utorka −30% na ženske dukserice i džempere",
        ctaLabel: "Pogledaj ponudu",
        ctaHref: "/akcija",
      },
    },
    { type: "PRODUCT_GRID" as const, title: "Na akciji", config: { source: "sale", limit: 8 } },
    { type: "BUNDLES" as const, title: "Kompleti", config: { limit: 3 } },
    {
      type: "TRUST_BAR" as const,
      config: {
        items: [
          { icon: "truck", text: "Dostava 1–3 radna dana" },
          { icon: "cash", text: "Plaćanje pouzećem" },
          { icon: "exchange", text: "Zamjena u roku od 14 dana" },
          { icon: "store", text: "Butik u Kakanju" },
        ],
      },
    },
  ];

  await db.homepageSection.createMany({
    data: sections.map((section, position) => ({ ...section, position })),
  });
}
