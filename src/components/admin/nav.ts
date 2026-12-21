/**
 * Admin navigation: the single list of admin sections (wave 2 agents own
 * different pages; nobody edits this list except the supervisor). Pages live
 * under `src/app/admin/(panel)/` so the auth guard in its layout applies.
 */
export type AdminNavItem = {
  href: string;
  label: string;
  /** Only OWNER sees it (e.g. settings). */
  ownerOnly?: boolean;
  group: "prodaja" | "katalog" | "sadrzaj" | "sistem";
};

export const ADMIN_NAV: readonly AdminNavItem[] = [
  { href: "/admin", label: "Pregled", group: "prodaja" },
  { href: "/admin/narudzbe", label: "Narudžbe", group: "prodaja" },
  { href: "/admin/zamjene", label: "Zamjene i povrati", group: "prodaja" },
  { href: "/admin/kupci", label: "Kupci", group: "prodaja" },
  { href: "/admin/izvjestaji", label: "Izvještaji", group: "prodaja" },
  { href: "/admin/proizvodi", label: "Proizvodi", group: "katalog" },
  { href: "/admin/kategorije", label: "Kategorije", group: "katalog" },
  { href: "/admin/snizenja", label: "Sniženja", group: "katalog" },
  { href: "/admin/kompleti", label: "Kompleti", group: "katalog" },
  { href: "/admin/pocetna", label: "Početna stranica", group: "sadrzaj" },
  { href: "/admin/zabranjene-rijeci", label: "Zabranjene riječi", group: "sadrzaj" },
  { href: "/admin/emailovi", label: "E-mail obavijesti", group: "sistem", ownerOnly: true },
  { href: "/admin/postavke", label: "Postavke", group: "sistem", ownerOnly: true },
];

export const ADMIN_NAV_GROUPS: Record<AdminNavItem["group"], string> = {
  prodaja: "Prodaja",
  katalog: "Katalog",
  sadrzaj: "Sadržaj",
  sistem: "Sistem",
};
