import Link from "next/link";
import { Suspense } from "react";

import { Logo } from "@/components/ui";
import { getMainNavigation } from "@/server/catalog/navigation";

import { CartButton } from "./cart-button";
import { SearchIcon, UserIcon } from "./icons";
import { ActiveMegaMenu, MegaMenu } from "./mega-menu";
import { MobileMenu } from "./mobile-menu";

const iconLink = "flex size-11 items-center justify-center text-navy hover:text-navy-hover";

/** Shop header: logo centred, menu (mobile drawer / desktop mega menu), search, account, cart. */
export async function SiteHeader() {
  const items = await getMainNavigation();
  return (
    <header className="relative z-30 border-b border-line bg-white">
      <p className="border-b border-line bg-cream px-4 py-1.5 text-center text-xs leading-snug text-navy">
        Demo projekat za portfolio: narudžbe se ne isporučuju i ništa se ne naplaćuje.
      </p>
      <div className="mx-auto grid max-w-7xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 py-2 sm:px-6 lg:px-8 lg:pt-4">
        <div className="flex items-center">
          <MobileMenu items={items} />
          <Link href="/pretraga" aria-label="Pretraga" className={`${iconLink} hidden lg:flex`}>
            <SearchIcon />
          </Link>
        </div>
        <Link href="/" aria-label="Luna Star – početna" className="flex min-h-11 items-center">
          <Logo className="text-[14px] text-navy min-[360px]:text-[20px] sm:text-[28px]" />
        </Link>
        <div className="flex items-center justify-end">
          <Link href="/pretraga" aria-label="Pretraga" className={`${iconLink} lg:hidden`}>
            <SearchIcon />
          </Link>
          <Link href="/moj-nalog" aria-label="Moj nalog" className={iconLink}>
            <UserIcon />
          </Link>
          <CartButton />
        </div>
      </div>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Suspense fallback={<MegaMenu items={items} pathname={null} />}>
          <ActiveMegaMenu items={items} />
        </Suspense>
      </div>
    </header>
  );
}
