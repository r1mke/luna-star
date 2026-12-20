import Link from "next/link";
import type { ReactNode } from "react";

import type { ShopSettings } from "@/server/settings";
import { formatKM } from "@/shared/format";

import { INFO_LINKS } from "./links";

const icon = "flex-none";

function shippingLines(settings: ShopSettings) {
  const { kakanjFee, bihFee } = settings.shipping;
  return {
    kakanj: kakanjFee === 0 ? "besplatna dostava" : `dostava ${formatKM(kakanjFee)}`,
    bih: `dostava ${formatKM(bihFee)}`,
  };
}

/** Delivery / payment / exchange summary under the add-to-cart button. */
export function ProductInfoBox({
  settings,
  exchangeable,
}: {
  settings: ShopSettings;
  exchangeable: boolean;
}) {
  const shipping = shippingLines(settings);
  return (
    <div className="flex flex-col gap-3 border border-line px-5 py-[18px] text-sm leading-normal">
      <div className="flex gap-3">
        <svg
          className={icon}
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          aria-hidden="true"
        >
          <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7" />
          <circle cx="7" cy="17" r="1.8" />
          <circle cx="17" cy="17" r="1.8" />
        </svg>
        <span>
          <b>Kakanj: {shipping.kakanj}</b> · cijela BiH: {shipping.bih}, 1–3 radna dana
        </span>
      </div>
      <div className="flex gap-3">
        <svg
          className={icon}
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          aria-hidden="true"
        >
          <rect x="3" y="6" width="18" height="12" rx="1" />
          <circle cx="12" cy="12" r="2.5" />
        </svg>
        <span>
          <b>Plaćanje pouzećem</b>: gotovinom kuriru
        </span>
      </div>
      <div className="flex gap-3">
        <svg
          className={icon}
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          aria-hidden="true"
        >
          <path d="M4 9h13l-3-3M20 15H7l3 3" />
        </svg>
        {exchangeable ? (
          <span>
            <b>Zamjena {settings.exchangeWindowDays} dana</b>: zahtjev šaljete iz svog naloga
          </span>
        ) : (
          <span>
            <b>Bez zamjene</b>: iz higijenskih razloga ovaj artikal nije moguće zamijeniti
          </span>
        )}
      </div>
    </div>
  );
}

function Accordion({
  title,
  open,
  children,
}: {
  title: string;
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <details open={open} className="group border-t border-line">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between font-bold [&::-webkit-details-marker]:hidden">
        {title}
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
          className="transition-transform group-open:rotate-180"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </summary>
      <div className="pb-4 text-sm leading-relaxed text-[#3E4659]">{children}</div>
    </details>
  );
}

/** Info accordions: Opis, Sastav i održavanje, Dostava i plaćanje, Zamjena i povrat. */
export function ProductAccordions({
  description,
  composition,
  care,
  settings,
  exchangeable,
}: {
  description: string;
  composition: string | null;
  care: string | null;
  settings: ShopSettings;
  exchangeable: boolean;
}) {
  const shipping = shippingLines(settings);
  const link = "font-semibold text-navy underline underline-offset-2";
  return (
    <div className="flex flex-col">
      {description && (
        <Accordion title="Opis" open>
          <p className="whitespace-pre-line">{description}</p>
        </Accordion>
      )}
      {(composition || care) && (
        <Accordion title="Sastav i održavanje">
          {composition && <p>{composition}</p>}
          {care && <p className={composition ? "mt-2" : undefined}>{care}</p>}
        </Accordion>
      )}
      <Accordion title="Dostava i plaćanje">
        <p>
          Kakanj: {shipping.kakanj}. Ostatak BiH: {shipping.bih} brzom poštom (
          {settings.shipping.courierName}), isporuka za 1–3 radna dana. Plaćate pouzećem, gotovinom
          kuriru pri preuzimanju.{" "}
          <Link href={INFO_LINKS.shipping} className={link}>
            Više o dostavi i plaćanju
          </Link>
        </p>
      </Accordion>
      <Accordion title="Zamjena i povrat">
        {exchangeable ? (
          <p>
            Artikal možete zamijeniti ili vratiti u roku od {settings.exchangeWindowDays} dana od
            preuzimanja, neoštećen i s etiketom. Zahtjev šaljete iz svog naloga ili nas pozovite na{" "}
            {settings.shop.phone}.{" "}
            <Link href={INFO_LINKS.exchange} className={link}>
              Pravila zamjene i povrata
            </Link>
          </p>
        ) : (
          <p>
            Iz higijenskih razloga ovaj artikal nije moguće zamijeniti ni vratiti, osim u slučaju
            oštećenja ili pogrešno poslanog artikla.{" "}
            <Link href={INFO_LINKS.exchange} className={link}>
              Pravila zamjene i povrata
            </Link>
          </p>
        )}
      </Accordion>
    </div>
  );
}
