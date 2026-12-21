"use client";

import { useState, type ReactNode } from "react";

import { processExchangeAction, saveExchangeNoteAction } from "@/app/admin/(panel)/zamjene/actions";
import { Button } from "@/components/ui";
import { isVoidExchange } from "@/domain/exchange";
import { replacementPriceDifference } from "@/domain/exchange-admin";
import { RETURN_CONDITION_LABELS, type ExchangeStatus, type ExchangeType } from "@/domain/types";
import { formatKM } from "@/shared/format";
import { LIMITS } from "@/shared/limits";
import { z } from "@/shared/validation/messages";
import { exchangeNoteSchema, parseExchangeStep } from "@/shared/schemas/admin-exchanges";
import { REFUND_METHOD_LABELS } from "@/shared/schemas/admin-orders";

import { CheckboxField, Options, SelectField, TextArea, TextField } from "./fields";
import { AdminFormMessage, useAdminForm } from "./use-admin-form";

export type ProcessItem = {
  id: string;
  /** "Majica (Crna, M)" */
  label: string;
  quantity: number;
  /** Regular unit price in the order. */
  unitPrice: number;
  newVariantId: string | null;
  /** Variants of the same product staff can send instead (pending exchanges only). */
  options: { id: string; label: string; stock: number; price: number }[];
};

const unknownStep = { success: false as const, error: new z.ZodError([]) };

/** Which replacement to send, with a notice when its price differs from the ordered one. */
function ReplacementField({ item }: { item: ProcessItem }) {
  const [variantId, setVariantId] = useState(item.newVariantId ?? "");
  const chosen = item.options.find((option) => option.id === variantId);
  const difference = chosen ? replacementPriceDifference(item, chosen.price) : 0;
  return (
    <div>
      <SelectField
        id={`zamjena-${item.id}`}
        name={`zamjena:${item.id}`}
        label={`Šaljemo umjesto: ${item.label}, ${item.quantity} kom.`}
        value={variantId}
        onChange={(event) => setVariantId(event.target.value)}
        required
      >
        {item.options.map((option) => (
          <option
            key={option.id}
            value={option.id}
            disabled={option.stock < item.quantity && option.id !== item.newVariantId}
          >
            {option.label} (na stanju {option.stock})
          </option>
        ))}
      </SelectField>
      <div aria-live="polite">
        {chosen && difference !== 0 && (
          <p className="mt-2 border-l-4 border-sale bg-[#FBEFEE] px-3 py-2 text-sm text-sale">
            <strong>Razlika u cijeni:</strong> zamjena je {difference > 0 ? "skuplja" : "jeftinija"}{" "}
            za {formatKM(Math.abs(difference))} (redovna cijena {formatKM(chosen.price)} umjesto{" "}
            {formatKM(item.unitPrice)} po komadu). Razlika se ne obračunava automatski: dogovorite
            je s kupcem prije odobrenja.
          </p>
        )}
      </div>
    </div>
  );
}

/** The one next step of a request: decide → receive → ship or refund → complete. */
export function ExchangeProcessForm({
  requestId,
  type,
  status,
  items,
  refund,
  shippingFee,
  shippingRefunded,
}: {
  requestId: string;
  type: ExchangeType;
  status: ExchangeStatus;
  items: readonly ProcessItem[];
  /** Value of the returned items (server-computed, for display). */
  refund: number;
  shippingFee: number;
  shippingRefunded: boolean;
}) {
  const { state, errors, pending, formProps } = useAdminForm(
    processExchangeAction,
    (form) => parseExchangeStep(form) ?? unknownStep,
  );

  const step = (name: string, children: ReactNode) => (
    <form {...formProps} key={name} className="flex flex-col gap-4">
      <input type="hidden" name="requestId" value={requestId} />
      <input type="hidden" name="step" value={name} />
      {children}
    </form>
  );

  return (
    <div>
      <AdminFormMessage state={state} />
      {status === "PENDING" &&
        step(
          "decision",
          <>
            {type === "EXCHANGE" &&
              items.map((item) => <ReplacementField key={item.id} item={item} />)}
            <TextArea
              id="message"
              name="message"
              label="Poruka kupcu"
              hint="Obavezna kod odbijanja. Kupac je dobija e-mailom i vidi u nalogu."
              maxLength={LIMITS.NOTE_MAX}
              error={errors.message}
            />
            <div className="flex flex-wrap gap-3">
              <Button type="submit" name="decision" value="APPROVE" disabled={pending}>
                Odobri
              </Button>
              <Button
                type="submit"
                name="decision"
                value="REJECT"
                variant="outline"
                disabled={pending}
              >
                Odbij
              </Button>
            </div>
          </>,
        )}
      {status === "APPROVED" &&
        step(
          "received",
          <>
            {items.map((item) => (
              <SelectField
                key={item.id}
                id={`stanje-${item.id}`}
                name={`stanje:${item.id}`}
                label={`Stanje robe: ${item.label}, ${item.quantity} kom.`}
              >
                <Options labels={RETURN_CONDITION_LABELS} />
              </SelectField>
            ))}
            <Button type="submit" className="self-start" disabled={pending}>
              Artikal je primljen
            </Button>
          </>,
        )}
      {status === "ITEM_RECEIVED" &&
        type === "EXCHANGE" &&
        step(
          "shipment",
          <>
            <TextField
              id="trackingNumber"
              name="trackingNumber"
              label="Broj nove pošiljke"
              required
              autoComplete="off"
              maxLength={LIMITS.TRACKING_NUMBER_MAX}
              error={errors.trackingNumber}
            />
            <Button type="submit" className="self-start" disabled={pending}>
              Nova pošiljka je poslana
            </Button>
          </>,
        )}
      {status === "ITEM_RECEIVED" &&
        type === "RETURN" &&
        step(
          "refund",
          <>
            <p className="text-sm text-navy">
              Iznos za povrat: <strong className="whitespace-nowrap">{formatKM(refund)}</strong>
            </p>
            <SelectField id="refundMethod" name="refundMethod" label="Način povrata novca">
              <Options labels={REFUND_METHOD_LABELS} />
            </SelectField>
            {shippingFee > 0 && !shippingRefunded && (
              <CheckboxField
                name="includeShipping"
                label={`Vrati i dostavu (+${formatKM(shippingFee)}), npr. kod greške butika`}
              />
            )}
            <Button type="submit" className="self-start" disabled={pending}>
              Novac je vraćen kupcu
            </Button>
          </>,
        )}
      {(status === "NEW_SHIPMENT_SENT" || status === "REFUNDED") &&
        step(
          "complete",
          <Button type="submit" className="self-start" disabled={pending}>
            Završi zahtjev
          </Button>,
        )}
      {(status === "COMPLETED" || isVoidExchange(status)) && (
        <p className="text-sm text-muted">Zahtjev je zatvoren.</p>
      )}
    </div>
  );
}

export function ExchangeNoteForm({ requestId, note }: { requestId: string; note: string | null }) {
  const { state, errors, pending, formProps } = useAdminForm(saveExchangeNoteAction, (form) =>
    exchangeNoteSchema.safeParse(Object.fromEntries(form)),
  );
  return (
    <form {...formProps} className="flex flex-col gap-3">
      <AdminFormMessage state={state} />
      <input type="hidden" name="requestId" value={requestId} />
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
