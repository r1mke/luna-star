import { connection } from "next/server";
import { Suspense } from "react";

import { getPromoBarMessages } from "@/server/homepage";

import { PromoBarMessages } from "./promo-bar-messages";

/** Used when no PROMO_BAR section is configured or visible. */
export const DEFAULT_PROMO_MESSAGES = [
  "Besplatna dostava u Kaknju",
  "10 KM za cijelu BiH",
  "Plaćanje pouzećem",
  "Zamjena 14 dana",
];

const BAR_CLASSES =
  "min-h-9 bg-navy px-4 py-2 text-center text-xs leading-5 font-medium tracking-wide text-cream sm:text-sm";

async function PromoBarContent() {
  // Section windows (od–do) depend on the current time.
  await connection();
  const messages = (await getPromoBarMessages(new Date())) ?? DEFAULT_PROMO_MESSAGES;
  return (
    <div className={BAR_CLASSES}>
      <PromoBarMessages messages={messages} />
    </div>
  );
}

export function PromoBar() {
  return (
    <Suspense fallback={<div className={BAR_CLASSES} aria-hidden="true" />}>
      <PromoBarContent />
    </Suspense>
  );
}
