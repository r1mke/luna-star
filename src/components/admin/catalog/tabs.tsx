import Link from "next/link";

import { cn } from "@/components/ui";

const TABS = [
  { href: "/admin/kategorije", label: "Kategorije" },
  { href: "/admin/kategorije/velicine", label: "Veličine" },
  { href: "/admin/kategorije/boje", label: "Boje" },
] as const;

export function CategoryTabs({ active }: { active: (typeof TABS)[number]["href"] }) {
  return (
    <nav aria-label="Kategorije, veličine i boje" className="mb-6 flex gap-1 border-b border-line">
      {TABS.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.href === active ? "page" : undefined}
          className={cn(
            "-mb-px flex min-h-11 items-center border-b-2 px-4 text-[15px] font-semibold",
            tab.href === active
              ? "border-navy text-navy"
              : "border-transparent text-muted hover:text-navy",
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
