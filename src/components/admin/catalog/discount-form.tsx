"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  createDiscountAction,
  previewDiscountAction,
  updateDiscountAction,
} from "@/app/admin/(panel)/snizenja/actions";
import { Button } from "@/components/ui";
import { flattenCategories } from "@/domain/category-rules";
import type { DiscountPreview } from "@/server/admin/discounts";
import type { PickerProduct } from "@/server/admin/products-queries";
import { formatKM } from "@/shared/format";
import { LIMITS } from "@/shared/limits";
import { discountFormSchema, type DiscountFormInput } from "@/shared/schemas/discount-admin";

import { useRunAction } from "./action-button";
import { CheckboxField, FieldGroup, PeriodFields, SelectField, TextField } from "./fields";
import { Card } from "./page-shell";
import { ProductPicker } from "./product-picker";
import { useAdminForm } from "./use-admin-form";
import { usePicked } from "./use-picked";

const WEEKDAYS = ["Pon", "Uto", "Sri", "Čet", "Pet", "Sub", "Ned"];

const EMPTY: DiscountFormInput = {
  label: "",
  kind: "CAMPAIGN",
  valueType: "PERCENT",
  value: "",
  scope: "ALL",
  categoryIds: [],
  productIds: [],
  startsAt: "",
  endsAt: "",
  weekdays: [],
  active: true,
};

const toggle = <T,>(list: readonly T[], item: T, on: boolean): T[] =>
  on ? [...list, item] : list.filter((x) => x !== item);

export function DiscountForm({
  discountId,
  initial = EMPTY,
  initialProducts = [],
  categories,
}: {
  discountId?: string;
  initial?: DiscountFormInput;
  initialProducts?: PickerProduct[];
  categories: { id: string; parentId: string | null; name: string; position: number }[];
}) {
  const router = useRouter();
  const { formRef, onSubmit, values, set, errors, validate, pending } = useAdminForm<
    DiscountFormInput,
    unknown
  >({
    schema: discountFormSchema,
    initial,
    action: (v) =>
      discountId ? updateDiscountAction({ id: discountId, discount: v }) : createDiscountAction(v),
    onSuccess: () => {
      if (!discountId) router.push("/admin/snizenja");
    },
    resetOnSuccess: !discountId,
  });
  const products = usePicked(initialProducts);
  const previewRun = useRunAction();
  const [preview, setPreview] = useState<{ key: string; data: DiscountPreview } | null>(null);
  const key = JSON.stringify(values);

  function showPreview() {
    if (!validate()) return;
    previewRun.run(
      () => previewDiscountAction({ id: discountId ?? null, discount: values }),
      (data) => setPreview({ key, data }),
    );
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-6">
      <Card title="Sniženje">
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            className="sm:col-span-2"
            label="Oznaka"
            required
            value={values.label}
            onValue={(v) => set("label", v)}
            error={errors.label}
            max={LIMITS.DISCOUNT_LABEL_MAX}
            hint="Vide je kupci, npr. Zimska rasprodaja."
          />
          <SelectField
            label="Vrsta popusta"
            value={values.valueType}
            onValue={(v) => set("valueType", v as DiscountFormInput["valueType"])}
            options={[
              { value: "PERCENT", label: "Postotak (%)" },
              { value: "FIXED", label: "Iznos (KM)" },
            ]}
          />
          <TextField
            label={values.valueType === "PERCENT" ? "Popust (%)" : "Popust (KM)"}
            required
            inputMode="decimal"
            value={values.value}
            onValue={(v) => set("value", v)}
            error={errors.value}
          />
        </div>
        <div className="mt-3">
          <CheckboxField
            label="Uključeno"
            checked={values.active}
            onChecked={(v) => set("active", v)}
          />
        </div>
      </Card>
      <Card title="Kada važi">
        <div className="space-y-5">
          <SelectField
            className="sm:max-w-sm"
            label="Trajanje"
            value={values.kind}
            onValue={(v) => set("kind", v as DiscountFormInput["kind"])}
            options={[
              { value: "CAMPAIGN", label: "Kampanja (cijeli period)" },
              { value: "WEEKLY", label: "Sedmično (odabrani dani)" },
            ]}
          />
          {values.kind === "WEEKLY" && (
            <FieldGroup label="Dani u sedmici" error={errors.weekdays}>
              <div className="flex flex-wrap gap-x-5">
                {WEEKDAYS.map((day, i) => (
                  <CheckboxField
                    key={day}
                    label={day}
                    checked={values.weekdays.includes(i + 1)}
                    onChecked={(on) => set("weekdays", toggle(values.weekdays, i + 1, on))}
                  />
                ))}
              </div>
            </FieldGroup>
          )}
          <PeriodFields
            startsAt={values.startsAt}
            endsAt={values.endsAt}
            errors={errors}
            onChange={set}
          />
        </div>
      </Card>
      <Card title="Na šta se odnosi">
        <div className="space-y-5">
          <SelectField
            className="sm:max-w-sm"
            label="Obuhvat"
            value={values.scope}
            onValue={(v) => set("scope", v as DiscountFormInput["scope"])}
            options={[
              { value: "ALL", label: "Svi proizvodi" },
              { value: "CATEGORIES", label: "Kategorije" },
              { value: "PRODUCTS", label: "Odabrani proizvodi" },
            ]}
          />
          {values.scope === "CATEGORIES" && (
            <FieldGroup
              label="Kategorije"
              error={errors.categoryIds}
              hint="Uključuje i sve podkategorije."
            >
              <div className="grid sm:grid-cols-2">
                {flattenCategories(categories).map((c) => (
                  <CheckboxField
                    key={c.id}
                    label={`${"— ".repeat(c.depth)}${c.name}`}
                    checked={values.categoryIds.includes(c.id)}
                    onChecked={(on) => set("categoryIds", toggle(values.categoryIds, c.id, on))}
                  />
                ))}
              </div>
            </FieldGroup>
          )}
          {values.scope === "PRODUCTS" && (
            <ProductPicker
              label="Dodaj proizvode"
              max={500}
              selected={products.byIds(values.productIds)}
              error={errors.productIds}
              onChange={(next) => {
                products.remember(next);
                set(
                  "productIds",
                  next.map((p) => p.id),
                );
              }}
            />
          )}
        </div>
      </Card>
      <Card
        title="Pregled cijena"
        actions={
          <Button variant="outline" onClick={showPreview} disabled={previewRun.pending}>
            {previewRun.pending ? "Računam…" : "Prikaži nove cijene"}
          </Button>
        }
      >
        {preview?.key === key ? (
          <PreviewTable preview={preview.data} />
        ) : (
          <p className="text-muted">Prije čuvanja provjerite koje cijene sniženje mijenja.</p>
        )}
      </Card>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Čuvam…" : "Sačuvaj sniženje"}
      </Button>
    </form>
  );
}

function PreviewTable({ preview }: { preview: DiscountPreview }) {
  if (preview.total === 0) return <p className="text-muted">Nijedan proizvod nije obuhvaćen.</p>;
  return (
    <div data-testid="discount-preview">
      <p className="mb-3 text-[15px]">Obuhvaćeno proizvoda: {preview.total}</p>
      <ul className="divide-y divide-line border-y border-line">
        {preview.rows.map((row) => (
          <li
            key={row.productId}
            className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2 text-[15px]"
          >
            <span className="min-w-0 break-words">{row.name}</span>
            <span className="whitespace-nowrap">
              {row.discounted === null ? (
                <>{formatKM(row.price)} (bez promjene)</>
              ) : (
                <>
                  <del className="text-muted">{formatKM(row.price)}</del>{" "}
                  <strong className="text-sale">{formatKM(row.discounted)}</strong>
                </>
              )}
            </span>
            {row.betterLabel && (
              <span className="w-full text-sm text-muted">
                Trenutno važi povoljnije sniženje: {row.betterLabel}
              </span>
            )}
          </li>
        ))}
      </ul>
      {preview.total > preview.rows.length && (
        <p className="mt-3 text-sm text-muted">
          Prikazano je prvih {preview.rows.length} proizvoda.
        </p>
      )}
    </div>
  );
}
