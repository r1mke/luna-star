import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PrintButton } from "@/components/admin/print-button";
import { PanelLink } from "@/components/admin/ui";
import { getDeliveryNote } from "@/server/admin/orders";
import { requireAdmin } from "@/server/auth/guards";
import { getShopSettings } from "@/server/settings";
import { formatKM } from "@/shared/format";
import { formatDate } from "@/shared/format-date";

export const metadata: Metadata = { title: "Otpremnica" };

/** Printable delivery note; the admin frame and the buttons are hidden in print. */
export default async function DeliveryNotePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [order, { shop }] = await Promise.all([getDeliveryNote(id), getShopSettings()]);
  if (!order) notFound();

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <PanelLink href={`/admin/narudzbe/${id}`}>← Narudžba {order.number}</PanelLink>
        <PrintButton>Štampaj</PrintButton>
      </div>
      <article className="mx-auto max-w-3xl bg-white p-5 text-sm text-navy sm:p-10 print:max-w-none print:p-0">
        <header className="flex flex-wrap justify-between gap-6 border-b border-navy pb-5">
          <div>
            <p className="font-serif text-2xl font-semibold">{shop.name}</p>
            <p>{shop.street}</p>
            <p>
              {shop.postalCode} {shop.city}
            </p>
            <p>Tel: {shop.phone}</p>
          </div>
          <div className="sm:text-right">
            <h1 className="text-xl font-bold">Otpremnica</h1>
            <p>Narudžba {order.number}</p>
            <p>Datum narudžbe: {formatDate(order.createdAt)}</p>
            {order.trackingNumber && (
              <p>
                {order.courierName}: {order.trackingNumber}
              </p>
            )}
          </div>
        </header>

        <section aria-label="Primalac" className="py-5">
          <h2 className="font-bold">Primalac</h2>
          <p>{order.fullName}</p>
          <p>{order.street}</p>
          <p>
            {order.postalCode} {order.cityName}
          </p>
          <p>Tel: {order.phone}</p>
          {order.customerNote && <p className="mt-2">Napomena: {order.customerNote}</p>}
        </section>

        <div className="overflow-x-auto" role="region" aria-label="Stavke otpremnice" tabIndex={0}>
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-y border-navy">
                <th scope="col" className="py-2 pr-3">
                  Artikal
                </th>
                <th scope="col" className="py-2 pr-3">
                  Šifra
                </th>
                <th scope="col" className="py-2 pr-3 text-right">
                  Kom.
                </th>
                <th scope="col" className="py-2 text-right">
                  Iznos
                </th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item) => (
                <tr key={item.id} className="border-b border-line">
                  <td className="py-2 pr-3">
                    {[item.productName, item.colorName, item.sizeLabel].filter(Boolean).join(", ")}
                  </td>
                  <td className="py-2 pr-3 whitespace-nowrap">{item.sku}</td>
                  <td className="py-2 pr-3 text-right">{item.quantity}</td>
                  <td className="py-2 text-right whitespace-nowrap">
                    {formatKM(item.finalUnitPrice * item.quantity)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <dl className="mt-4 ml-auto grid max-w-xs grid-cols-2 gap-y-1">
          <dt>Artikli</dt>
          <dd className="text-right">{formatKM(order.subtotal - order.discountTotal)}</dd>
          <dt>Dostava</dt>
          <dd className="text-right">{formatKM(order.shippingFee)}</dd>
          <dt className="font-bold">Za naplatu pouzećem</dt>
          <dd className="text-right font-bold whitespace-nowrap">{formatKM(order.total)}</dd>
        </dl>
        <p className="mt-12 flex justify-between gap-6">
          <span className="border-t border-navy pt-1 pr-10">Izdao</span>
          <span className="border-t border-navy pt-1 pr-10">Primio</span>
        </p>
      </article>
    </>
  );
}
