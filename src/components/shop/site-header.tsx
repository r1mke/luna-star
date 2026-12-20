import Link from "next/link";

import { StarIcon } from "@/components/ui";

export function SiteHeader() {
  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex max-w-7xl items-center px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex min-h-16 items-center gap-2 font-serif text-3xl font-semibold tracking-wide text-navy"
          aria-label="Mavi Star – početna"
        >
          Mavi Star
          <StarIcon size={18} className="-mt-3 text-gold" />
        </Link>
      </div>
    </header>
  );
}
