"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch, type FieldErrors, type Resolver } from "react-hook-form";

import { createExchangeRequestAction } from "@/app/(shop)/moj-nalog/zahtjevi/actions";
import { Button, FieldError, Label, cn, fieldErrorId } from "@/components/ui";
import { ELIGIBILITY_MESSAGES, isReasonAllowed } from "@/domain/exchange";
import { ONE_SIZE_LABEL } from "@/domain/product-selection";
import {
  EXCHANGE_REASONS,
  EXCHANGE_REASON_LABELS,
  type ExchangeReason,
  type ExchangeType,
} from "@/domain/types";
import type { ReplacementOption, RequestFormItem } from "@/server/exchanges/customer-queries";
import { LIMITS } from "@/shared/limits";
import {
  exchangeRequestSchema,
  type ExchangeRequestInput,
  type ExchangeRequestValues,
} from "@/shared/schemas/exchange-request";

import { CONNECTION_ERROR, isNavigation } from "./form-field";
import { Notice } from "./parts";

type FormValues = {
  type: ExchangeType;
  reason: string;
  note: string;
  lines: { selected: boolean; quantity: string; newVariantId: string }[];
};

const variantLabel = (colorName: string, sizeLabel: string | null) =>
  sizeLabel && sizeLabel !== ONE_SIZE_LABEL ? `${colorName}, ${sizeLabel}` : colorName;

/** An item can be picked when units are left and (for an exchange) something to swap it for. */
const isSelectable = (item: RequestFormItem, type: ExchangeType) =>
  item.remaining > 0 && (type === "RETURN" || item.options.length > 0);

const selectClasses =
  "min-h-11 w-full rounded-sm border border-line bg-white px-3 text-base text-navy focus-visible:border-navy";

/** Exchange or return request; validated with the same schema the server uses. */
export function RequestForm({
  orderNumber,
  items,
}: {
  orderNumber: string;
  items: RequestFormItem[];
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  /** Form rows → server input: only the picked rows; `rows[i]` is the row of `items[i]`. */
  const toInput = (v: FormValues) => {
    const rows = items.flatMap((item, i) =>
      v.lines[i]!.selected && isSelectable(item, v.type) ? [i] : [],
    );
    const input = {
      orderNumber,
      type: v.type,
      reason: v.reason as ExchangeRequestInput["reason"],
      note: v.note,
      items: rows.map((i) => ({
        orderItemId: items[i]!.id,
        quantity: Number(v.lines[i]!.quantity),
        ...(v.type === "EXCHANGE" && { newVariantId: v.lines[i]!.newVariantId || null }),
      })),
    } satisfies ExchangeRequestInput;
    return { input, rows };
  };

  const resolver: Resolver<FormValues, unknown, ExchangeRequestValues> = async (values) => {
    const { input, rows } = toInput(values);
    const parsed = exchangeRequestSchema.safeParse(input);
    const reasonAllowed = rows.every((i) => isReasonAllowed(items[i]!.exchangeable, input.reason));
    if (parsed.success && reasonAllowed) return { values: parsed.data, errors: {} };

    const errors: FieldErrors<FormValues> = {};
    if (input.reason && !reasonAllowed) {
      errors.reason = { type: "category", message: ELIGIBILITY_MESSAGES.NOT_EXCHANGEABLE };
    }
    const lines: { newVariantId?: { type: string; message: string } }[] = [];
    let linesMessage: string | undefined;
    for (const { path, message } of parsed.error?.issues ?? []) {
      const fieldError = { type: "schema", message };
      if (path[0] === "reason") errors.reason ??= fieldError;
      else if (path[0] === "note") errors.note ??= fieldError;
      else if (path[0] === "items" && typeof path[1] === "number") {
        lines[rows[path[1]]!] ??= { newVariantId: fieldError };
      } else linesMessage ??= message;
    }
    if (linesMessage) errors.lines = { root: { type: "schema", message: linesMessage } };
    else if (lines.length > 0) errors.lines = lines;
    return { values: {}, errors };
  };

  const canExchange = items.some((i) => isSelectable(i, "EXCHANGE"));
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues, unknown, ExchangeRequestValues>({
    resolver,
    defaultValues: {
      type: canExchange ? "EXCHANGE" : "RETURN",
      reason: "",
      note: "",
      lines: items.map(() => ({ selected: false, quantity: "1", newVariantId: "" })),
    },
  });
  const type = useWatch({ control, name: "type" });
  const lines = useWatch({ control, name: "lines" });

  /** A hygiene item is picked: only the shop's mistakes are valid reasons. */
  const reasonDisabled = (reason: ExchangeReason) =>
    items.some(
      (item, i) =>
        isSelectable(item, type) &&
        lines[i]!.selected &&
        !isReasonAllowed(item.exchangeable, reason),
    );

  const onSubmit = async (values: ExchangeRequestValues) => {
    setError(null);
    try {
      const result = await createExchangeRequestAction(values);
      if (result.status === "OK") {
        router.replace(`/moj-nalog/zahtjevi/${result.requestId}?novo=1`);
        return;
      }
      setError(result.message);
      // Show what is still available (another request, stock changed).
      router.refresh();
    } catch (e) {
      if (!isNavigation(e)) setError(CONNECTION_ERROR);
    }
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="max-w-2xl space-y-8"
      aria-label="Zahtjev za zamjenu ili povrat"
    >
      <fieldset>
        <legend className="mb-3 font-serif text-2xl font-semibold">Šta želite?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              ["EXCHANGE", "Zamjena", "Druga veličina ili boja istog artikla"],
              ["RETURN", "Povrat", "Vraćate artikal i dobijate novac nazad"],
            ] as const
          ).map(([value, label, hint]) => (
            <label
              key={value}
              className={cn(
                "flex min-h-11 cursor-pointer items-start gap-3 border px-4 py-3",
                type === value ? "border-navy" : "border-[#D9D3C9]",
              )}
            >
              <input
                type="radio"
                value={value}
                className="mt-0.5 size-5 flex-none accent-navy"
                {...register("type")}
              />
              <span>
                <span className="font-semibold">{label}</span>
                <span className="block text-sm text-muted">{hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-3 font-serif text-2xl font-semibold">Artikli</legend>
        <ul className="space-y-3">
          {items.map((item, i) => {
            const selectable = isSelectable(item, type);
            const picked = selectable && lines[i]!.selected;
            const variantError = errors.lines?.[i]?.newVariantId?.message;
            const quantityId = `quantity-${i}`;
            const variantId = `variant-${i}`;
            return (
              <li key={item.id} className="border border-line p-4" data-testid="request-item">
                <label
                  className={cn(
                    "flex min-h-11 items-start gap-3",
                    selectable ? "cursor-pointer" : "text-muted",
                  )}
                >
                  <input
                    type="checkbox"
                    disabled={!selectable}
                    className="mt-0.5 size-5 flex-none accent-navy"
                    {...register(`lines.${i}.selected`)}
                  />
                  <span>
                    <span className="font-semibold">{item.productName}</span>
                    <span className="block text-sm text-muted">
                      {variantLabel(item.colorName, item.sizeLabel)}
                    </span>
                    {!selectable ? (
                      <span className="mt-1 block text-sm">{unavailableReason(item)}</span>
                    ) : (
                      !item.exchangeable && (
                        <span className="mt-1 block text-sm text-muted">
                          Iz higijenskih razloga samo ako je oštećen ili pogrešno poslan.
                        </span>
                      )
                    )}
                  </span>
                </label>

                {picked && (
                  <div className="mt-4 grid gap-4 sm:grid-cols-[120px_1fr]">
                    <div>
                      <Label htmlFor={quantityId}>Količina</Label>
                      <select
                        id={quantityId}
                        className={selectClasses}
                        {...register(`lines.${i}.quantity`)}
                      >
                        {Array.from(
                          { length: Math.min(item.remaining, LIMITS.QUANTITY_MAX) },
                          (_, n) => (
                            <option key={n + 1} value={n + 1}>
                              {n + 1}
                            </option>
                          ),
                        )}
                      </select>
                    </div>
                    {type === "EXCHANGE" && (
                      <div>
                        <Label htmlFor={variantId} required>
                          Nova veličina ili boja
                        </Label>
                        <select
                          id={variantId}
                          className={cn(selectClasses, variantError && "border-sale")}
                          aria-invalid={variantError ? true : undefined}
                          aria-describedby={variantError ? fieldErrorId(variantId) : undefined}
                          {...register(`lines.${i}.newVariantId`)}
                        >
                          <option value="">Odaberite…</option>
                          {groupByColor(item.options).map(([color, options]) => (
                            <optgroup key={color} label={color}>
                              {options.map((o) => (
                                <option
                                  key={o.id}
                                  value={o.id}
                                  disabled={o.stock < Number(lines[i]!.quantity)}
                                >
                                  {variantLabel(o.colorName, o.sizeLabel)}
                                </option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                        <FieldError id={fieldErrorId(variantId)} message={variantError} />
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <FieldError id={fieldErrorId("lines")} message={errors.lines?.root?.message} />
      </fieldset>

      <fieldset className="space-y-5">
        <legend className="mb-3 font-serif text-2xl font-semibold">Razlog</legend>
        <div>
          <Label htmlFor="reason" required>
            Razlog zahtjeva
          </Label>
          <select
            id="reason"
            className={cn(selectClasses, errors.reason && "border-sale")}
            aria-invalid={errors.reason ? true : undefined}
            aria-describedby={errors.reason ? fieldErrorId("reason") : undefined}
            {...register("reason")}
          >
            <option value="">Odaberite…</option>
            {EXCHANGE_REASONS.map((r) => (
              <option key={r} value={r} disabled={reasonDisabled(r)}>
                {EXCHANGE_REASON_LABELS[r]}
              </option>
            ))}
          </select>
          <FieldError id={fieldErrorId("reason")} message={errors.reason?.message} />
        </div>
        <div>
          <Label htmlFor="note">Napomena</Label>
          <textarea
            id="note"
            rows={3}
            maxLength={LIMITS.NOTE_MAX}
            placeholder="Npr. opišite oštećenje ili šta ne odgovara"
            className="w-full rounded-sm border border-line bg-white px-3 py-2 text-base text-navy placeholder:text-muted focus-visible:border-navy"
            aria-invalid={errors.note ? true : undefined}
            aria-describedby={errors.note ? fieldErrorId("note") : undefined}
            {...register("note")}
          />
          <FieldError id={fieldErrorId("note")} message={errors.note?.message} />
        </div>
      </fieldset>

      {error && <Notice tone="error">{error}</Notice>}
      <div>
        <Button type="submit" size="lg" disabled={isSubmitting} className="w-full sm:w-auto">
          {isSubmitting ? "Šaljemo zahtjev…" : "Pošalji zahtjev"}
        </Button>
        <p className="mt-3 text-sm text-muted">
          Artikal treba biti nenošen, neopran i s originalnom etiketom. Odabranu zamjenu rezervišemo
          kada odobrimo zahtjev.
        </p>
      </div>
    </form>
  );
}

function unavailableReason(item: RequestFormItem): string {
  if (item.remaining === 0) return "Za ovaj artikal već postoji zahtjev ili je vraćen.";
  return "Trenutno nema druge veličine ni boje na stanju. Možete zatražiti povrat.";
}

function groupByColor(options: ReplacementOption[]): [string, ReplacementOption[]][] {
  const groups = new Map<string, ReplacementOption[]>();
  for (const o of options) groups.set(o.colorName, [...(groups.get(o.colorName) ?? []), o]);
  return [...groups];
}
