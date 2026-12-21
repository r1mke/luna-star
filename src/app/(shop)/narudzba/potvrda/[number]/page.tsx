import type { Metadata } from "next";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ButtonLink, Price, StarIcon } from "@/components/ui";
import { ORDER_COOKIE_NAME } from "@/server/orders/order-token";
import { getOrderForConfirmation, type OrderConfirmation } from "@/server/orders/place-order";
import { formatKM } from "@/shared/format";

import { ConfirmationSkeleton } from "./skeleton";

export const metadata: Metadata = {
  title: "Narudžba primljena",
  robots: { index: false, follow: false },
};

type Props = {
  params: Promise<{ number: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const ORDER_NUMBER = /^MS-\d{6,12}$/;

export default function ConfirmationPage({ params, searchParams }: Props) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:py-16">
      <Suspense fallback={<ConfirmationSkeleton />}>
        <Confirmation params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Confirmation({ params, searchParams }: Props) {
  const [{ number }, query, cookieStore] = await Promise.all([params, searchParams, cookies()]);
  if (!ORDER_NUMBER.test(number)) notFound();
  const wantsAccount = query.nalog === "1";
  // The token check reads the clock: request-time only.
  await io();
  const order = await getOrderForConfirmation(number, cookieStore.get(ORDER_COOKIE_NAME)?.value);

  return (
    <>
      <header className="text-center">
        <StarIcon size={32} className="mx-auto text-gold" />
        <h1 className="mt-4 font-serif text-4xl font-semibold sm:text-5xl">Hvala na narudžbi!</h1>
        <p className="mt-4 text-lg">
          {order ? (
            <>
              Vaša narudžba <strong data-testid="order-number">{order.number}</strong> je primljena.
            </>
          ) : (
            "Vaša narudžba je primljena."
          )}
        </p>
      </header>

      {order && <OrderDetails order={order} />}

      <section className="mt-10 bg-cream p-6" aria-labelledby="next-steps">
        <h2 id="next-steps" className="font-serif text-2xl font-semibold">
          Šta slijedi
        </h2>
        <ol className="mt-4 list-decimal space-y-2 pl-5">
          <li>Nazvat ćemo vas na broj telefona iz narudžbe da potvrdimo narudžbu.</li>
          <li>Nakon potvrde paket šaljemo, a dostava traje 1–3 radna dana.</li>
          <li>
            <strong>Plaćate pouzećem kuriru</strong>, gotovinom pri preuzimanju paketa.
          </li>
        </ol>
      </section>

      {wantsAccount && (
        <section className="mt-8 border border-navy p-6 text-center" aria-labelledby="account-cta">
          <h2 id="account-cta" className="font-serif text-2xl font-semibold">
            Napravite nalog
          </h2>
          <p className="mt-2 text-muted">
            S nalogom pratite narudžbe i jednostavno zatražite zamjenu.
          </p>
          <ButtonLink
            className="mt-4"
            href={
              order ? `/registracija?email=${encodeURIComponent(order.email)}` : "/registracija"
            }
          >
            Napravi nalog
          </ButtonLink>
        </section>
      )}

      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <ButtonLink href="/">Nastavi kupovinu</ButtonLink>
        <ButtonLink href="/kontakt" variant="outline">
          Kontakt
        </ButtonLink>
      </div>
    </>
  );
}

function OrderDetails({ order }: { order: OrderConfirmation }) {
  return (
    <div className="mt-10 grid gap-8 sm:grid-cols-2">
      <section aria-labelledby="order-items" className="sm:col-span-2">
        <h2 id="order-items" className="font-serif text-2xl font-semibold">
          Artikli
        </h2>
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {order.items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="font-semibold">
                  {item.productName}{" "}
                  <span className="font-normal text-muted">× {item.quantity}</span>
                </p>
                <p className="text-sm text-muted">
                  {item.colorName}
                  {item.sizeLabel && ` · ${item.sizeLabel}`}
                  {item.isBundle && " · Komplet"}
                  {item.discountLabel && ` · ${item.discountLabel}`}
                </p>
                <Price
                  amount={item.finalUnitPrice}
                  oldAmount={item.unitPrice}
                  className="text-sm"
                />
              </div>
              <p className="font-bold whitespace-nowrap">
                {formatKM(item.finalUnitPrice * item.quantity)}
              </p>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted">Međuzbir</dt>
            <dd className="font-semibold">{formatKM(order.subtotal)}</dd>
          </div>
          {order.discountTotal > 0 && (
            <div className="flex justify-between text-sale">
              <dt>Popust</dt>
              <dd className="font-semibold">−{formatKM(order.discountTotal)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-muted">Dostava</dt>
            <dd className="font-semibold" data-testid="confirmation-shipping">
              {order.shippingFee === 0 ? "Besplatna (0,00 KM)" : formatKM(order.shippingFee)}
            </dd>
          </div>
          <div className="flex justify-between border-t border-line pt-3 text-base">
            <dt className="font-bold">Ukupno za plaćanje pouzećem</dt>
            <dd className="font-bold" data-testid="confirmation-total">
              {formatKM(order.total)}
            </dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="delivery-address">
        <h2 id="delivery-address" className="font-serif text-2xl font-semibold">
          Adresa za dostavu
        </h2>
        <address className="mt-3 leading-relaxed not-italic">
          {order.fullName}
          <br />
          {order.street}
          <br />
          {order.postalCode} {order.cityName}
          <br />
          {order.phone}
        </address>
      </section>
      <section aria-labelledby="payment">
        <h2 id="payment" className="font-serif text-2xl font-semibold">
          Plaćanje
        </h2>
        <p className="mt-3">Plaćate pouzećem kuriru, gotovinom pri preuzimanju.</p>
        <p className="mt-2 text-sm text-muted">E-mail za obavijesti: {order.email}</p>
      </section>
    </div>
  );
}
