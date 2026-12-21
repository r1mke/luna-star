import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { BackLink, Notice, PageTitle } from "@/components/account/parts";
import { RequestForm } from "@/components/account/request-form";
import { ELIGIBILITY_MESSAGES } from "@/domain/exchange";
import { requireUser } from "@/server/auth/guards";
import { getRequestForm } from "@/server/exchanges/customer-queries";
import { formatDateTime } from "@/shared/format-date";

export const metadata: Metadata = { title: "Zamjena ili povrat" };

type Props = { params: Promise<{ number: string }> };

export default async function NewRequestPage({ params }: Props) {
  const { number } = await params;
  const orderPath = `/moj-nalog/narudzbe/${encodeURIComponent(number)}`;
  const user = await requireUser({ returnTo: `${orderPath}/zahtjev` });
  const form = await getRequestForm(user.id, number, new Date());
  if (!form) notFound();
  const { availability } = form;

  return (
    <>
      <BackLink href={orderPath}>Narudžba {form.orderNumber}</BackLink>
      <PageTitle
        intro={
          availability.ok && (
            <>
              Zahtjev možete poslati do {formatDateTime(availability.deadline)}.{" "}
              <Link href="/zamjena-i-povrat" className="underline underline-offset-4">
                Pravila zamjene i povrata
              </Link>
            </>
          )
        }
      >
        Zamjena ili povrat
      </PageTitle>
      {availability.ok ? (
        // A new key starts a clean form when the requestable units change.
        <RequestForm
          key={form.items.map((i) => i.remaining).join()}
          orderNumber={form.orderNumber}
          items={form.items}
        />
      ) : (
        <Notice tone="error">
          {availability.reason === "QUANTITY_EXCEEDED"
            ? "Za sve artikle iz ove narudžbe zahtjev je već poslan."
            : ELIGIBILITY_MESSAGES[availability.reason]}
        </Notice>
      )}
    </>
  );
}
