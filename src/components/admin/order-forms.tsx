"use client";

import { useState } from "react";

import {
  changeOrderStatusAction,
  recordReturnAction,
  saveOrderNoteAction,
  setCodCollectedAction,
} from "@/app/admin/(panel)/narudzbe/actions";
import { Button, FieldError } from "@/components/ui";
import { refundAmount } from "@/domain/exchange";
import { EXCHANGE_REASON_LABELS, RETURN_CONDITION_LABELS, type OrderStatus } from "@/domain/types";
import { formatKM } from "@/shared/format";
import { LIMITS } from "@/shared/limits";
import {
  codCollectedSchema,
  orderNoteSchema,
  orderStatusChangeSchema,
  recordReturnSchema,
  REFUND_METHOD_LABELS,
  returnFormInput,
} from "@/shared/schemas/admin-orders";

import { CheckboxField, Options, SelectField, TextArea, TextField } from "./fields";
import { AdminFormMessage, useAdminForm } from "./use-admin-form";

const NEXT_LABELS: Partial<Record<OrderStatus, string>> = {
  CONFIRMED: "Potvrdi (kupac pozvan)",
  PACKED: "Označi kao spakovanu",
  SHIPPED: "Označi kao poslanu",
  DELIVERED: "Označi kao isporučenu",
  REFUSED: "Kupac nije preuzeo paket",
  CANCELLED: "Otkaži narudžbu",
};

const summaryClass =
  "flex min-h-11 cursor-pointer items-center text-sm font-semibold text-sale underline underline-offset-4";

export function OrderStatusForm({
  orderId,
  status,
  next,
  courierName,
}: {
  orderId: string;
  status: OrderStatus;
  /** Allowed next statuses, computed on the server from the domain. */
  next: readonly OrderStatus[];
  courierName: string;
}) {
  const { state, errors, pending, formProps } = useAdminForm(changeOrderStatusAction, (form) =>
    orderStatusChangeSchema.safeParse(Object.fromEntries(form)),
  );
  const hidden = (to: OrderStatus) => (
    <>
      <input type="hidden" name="orderId" value={orderId} />
      <input type="hidden" name="from" value={status} />
      <input type="hidden" name="to" value={to} />
    </>
  );

  return (
    <div>
      <AdminFormMessage state={state} />
      {next.length === 0 && (
        <p className="text-sm text-muted">Za ovaj status nema daljih koraka.</p>
      )}
      <div className="flex flex-col gap-3">
        {next.map((to) => {
          const label = NEXT_LABELS[to] ?? to;
          if (to === "SHIPPED") {
            return (
              <form key={to} {...formProps} className="flex flex-col gap-3">
                {hidden(to)}
                <TextField
                  id="courierName"
                  name="courierName"
                  label="Kurirska služba"
                  required
                  maxLength={LIMITS.COURIER_NAME_MAX}
                  defaultValue={courierName}
                  error={errors.courierName}
                />
                <TextField
                  id="trackingNumber"
                  name="trackingNumber"
                  label="Broj pošiljke"
                  required
                  autoComplete="off"
                  maxLength={LIMITS.TRACKING_NUMBER_MAX}
                  error={errors.trackingNumber}
                />
                <Button type="submit" disabled={pending}>
                  {label}
                </Button>
              </form>
            );
          }
          if (to === "CANCELLED" || to === "REFUSED") {
            return (
              <details key={to}>
                <summary className={summaryClass}>{label}</summary>
                <form {...formProps} className="mt-2 flex flex-col gap-3">
                  {hidden(to)}
                  <TextArea
                    id={`reason-${to}`}
                    name="reason"
                    label={to === "CANCELLED" ? "Razlog otkazivanja" : "Interna napomena"}
                    hint={
                      to === "CANCELLED"
                        ? "Razlog dobija i kupac. Artikli se vraćaju na zalihu."
                        : "Vidi je samo osoblje. Artikli se vraćaju na zalihu, a kupac dobija oznaku."
                    }
                    required={to === "CANCELLED"}
                    maxLength={LIMITS.NOTE_MAX}
                    error={errors.reason}
                  />
                  <Button type="submit" variant="outline" disabled={pending}>
                    {to === "CANCELLED" ? "Potvrdi otkazivanje" : "Potvrdi odbijenu pošiljku"}
                  </Button>
                </form>
              </details>
            );
          }
          return (
            <form key={to} {...formProps}>
              {hidden(to)}
              <Button type="submit" className="w-full" disabled={pending}>
                {label}
              </Button>
            </form>
          );
        })}
      </div>
    </div>
  );
}

export function CodForm({ orderId, collected }: { orderId: string; collected: boolean }) {
  const { state, pending, formProps } = useAdminForm(setCodCollectedAction, (form) =>
    codCollectedSchema.safeParse(Object.fromEntries(form)),
  );
  return (
    <form {...formProps} className="mt-3">
      <AdminFormMessage state={state} />
      <input type="hidden" name="orderId" value={orderId} />
      <input type="hidden" name="collected" value={collected ? "ne" : "da"} />
      <Button type="submit" variant={collected ? "link" : "outline"} disabled={pending}>
        {collected ? "Poništi oznaku naplate" : "Označi pouzeće kao naplaćeno"}
      </Button>
    </form>
  );
}

export function OrderNoteForm({ orderId, note }: { orderId: string; note: string | null }) {
  const { state, errors, pending, formProps } = useAdminForm(saveOrderNoteAction, (form) =>
    orderNoteSchema.safeParse(Object.fromEntries(form)),
  );
  return (
    <form {...formProps} className="flex flex-col gap-3">
      <AdminFormMessage state={state} />
      <input type="hidden" name="orderId" value={orderId} />
      <TextArea
        id="internalNote"
        name="internalNote"
        label="Bilješka"
        hint="Vidi je samo osoblje."
        maxLength={LIMITS.INTERNAL_NOTE_MAX}
        defaultValue={note ?? ""}
        error={errors.internalNote}
      />
      <Button type="submit" variant="outline" className="self-start" disabled={pending}>
        Spremi bilješku
      </Button>
    </form>
  );
}

export type ReturnFormItem = {
  id: string;
  name: string;
  details: string;
  returnable: number;
  finalUnitPrice: number;
};

export function ReturnForm({
  orderId,
  items,
  shippingFee,
  shippingRefunded,
}: {
  orderId: string;
  items: readonly ReturnFormItem[];
  shippingFee: number;
  shippingRefunded: boolean;
}) {
  const { state, errors, pending, formProps } = useAdminForm(recordReturnAction, (form) =>
    recordReturnSchema.safeParse(returnFormInput(form)),
  );
  // After a recorded return the quantities change: fields and preview start over.
  const version = items.map((i) => i.returnable).join("-");
  const [preview, setPreview] = useState({ version, amount: 0 });
  const amount = preview.version === version ? preview.amount : 0;
  const open = items.filter((item) => item.returnable > 0);

  function updatePreview(form: HTMLFormElement) {
    const data = new FormData(form);
    const lines = open.map((item) => {
      const quantity = Number(data.get(`kolicina:${item.id}`));
      return {
        finalUnitPrice: item.finalUnitPrice,
        quantity: Number.isInteger(quantity) ? Math.min(Math.max(quantity, 0), item.returnable) : 0,
      };
    });
    const includeShipping = data.get("includeShipping") === "on";
    const some = lines.some((l) => l.quantity > 0);
    // Only a preview; the server computes the amount that is stored.
    setPreview({
      version,
      amount: some ? refundAmount(lines, { includeShipping, shippingFee }) : 0,
    });
  }

  return (
    <div>
      <AdminFormMessage state={state} />
      {open.length === 0 ? (
        <p className="text-sm text-muted">
          Nema artikala za povrat: sve je vraćeno ili je dio zahtjeva za zamjenu ili povrat.
        </p>
      ) : (
        <form
          {...formProps}
          key={version}
          onChange={(event) => updatePreview(event.currentTarget)}
          className="flex flex-col gap-4"
        >
          <input type="hidden" name="orderId" value={orderId} />
          <ul className="flex flex-col divide-y divide-line">
            {open.map((item) => (
              <li
                key={item.id}
                className="grid gap-3 py-3 first:pt-0 sm:grid-cols-[1fr_7rem_12rem]"
              >
                <div className="text-sm">
                  <p className="font-semibold text-navy">{item.name}</p>
                  <p className="text-muted">
                    {item.details} · {formatKM(item.finalUnitPrice)} · može se vratiti:{" "}
                    {item.returnable}
                  </p>
                </div>
                <input type="hidden" name={`moguce:${item.id}`} value={item.returnable} />
                <TextField
                  id={`kolicina-${item.id}`}
                  name={`kolicina:${item.id}`}
                  label="Količina"
                  aria-label={`Količina za povrat: ${item.name}, ${item.details}`}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={item.returnable}
                  defaultValue={0}
                />
                <SelectField
                  id={`stanje-${item.id}`}
                  name={`stanje:${item.id}`}
                  label="Stanje robe"
                  aria-label={`Stanje robe: ${item.name}, ${item.details}`}
                >
                  <Options labels={RETURN_CONDITION_LABELS} />
                </SelectField>
              </li>
            ))}
          </ul>
          <FieldError id="items-error" message={errors.items} />
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField id="return-reason" name="reason" label="Razlog">
              <Options labels={EXCHANGE_REASON_LABELS} />
            </SelectField>
            <SelectField id="refundMethod" name="refundMethod" label="Način povrata novca">
              <Options labels={REFUND_METHOD_LABELS} />
            </SelectField>
          </div>
          {shippingFee > 0 && !shippingRefunded && (
            <CheckboxField
              name="includeShipping"
              label={`Vrati i dostavu (${formatKM(shippingFee)}), npr. kod greške butika`}
            />
          )}
          <TextArea
            id="return-note"
            name="internalNote"
            label="Interna bilješka"
            maxLength={LIMITS.INTERNAL_NOTE_MAX}
            error={errors.internalNote}
          />
          <p className="text-sm text-navy" aria-live="polite">
            Iznos za povrat kupcu: <strong className="whitespace-nowrap">{formatKM(amount)}</strong>
          </p>
          <Button type="submit" className="self-start" disabled={pending}>
            Evidentiraj povrat
          </Button>
        </form>
      )}
    </div>
  );
}
