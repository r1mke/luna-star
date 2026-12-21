"use client";

import { useRouter } from "next/navigation";

import { createBundleAction, updateBundleAction } from "@/app/admin/(panel)/kompleti/actions";
import { Button } from "@/components/ui";
import { bundleSaving } from "@/domain/discount-admin";
import type { PickerProduct } from "@/server/admin/products-queries";
import { formatKM } from "@/shared/format";
import { parseKM } from "@/shared/money-input";
import { LIMITS } from "@/shared/limits";
import { bundleFormSchema, type BundleFormInput } from "@/shared/schemas/discount-admin";

import { CheckboxField, PeriodFields, SelectField, TextField, TextareaField } from "./fields";
import { ImageField } from "./image-field";
import { Card } from "./page-shell";
import { ProductPicker } from "./product-picker";
import { useAdminForm } from "./use-admin-form";
import { usePicked } from "./use-picked";

const EMPTY: BundleFormInput = {
  name: "",
  slug: "",
  description: "",
  price: "",
  imageUrl: "",
  active: true,
  startsAt: "",
  endsAt: "",
  items: [],
};

const QUANTITIES = Array.from({ length: LIMITS.QUANTITY_MAX }, (_, i) => String(i + 1));

export function BundleForm({
  bundleId,
  initial = EMPTY,
  initialProducts = [],
}: {
  bundleId?: string;
  initial?: BundleFormInput;
  initialProducts?: PickerProduct[];
}) {
  const router = useRouter();
  const { formRef, onSubmit, values, set, errors, pending } = useAdminForm<
    BundleFormInput,
    unknown
  >({
    schema: bundleFormSchema,
    initial,
    action: (v) =>
      bundleId ? updateBundleAction({ id: bundleId, bundle: v }) : createBundleAction(v),
    onSuccess: () => {
      if (!bundleId) router.push("/admin/kompleti");
    },
    resetOnSuccess: !bundleId,
  });
  const products = usePicked(initialProducts);
  const selected = products.byIds(values.items.map((i) => i.productId));
  const quantityOf = (id: string) => values.items.find((i) => i.productId === id)?.quantity ?? 1;
  const price = parseKM(values.price);
  const { sum, saving } = bundleSaving(
    selected.map((p) => ({ price: p.price, quantity: quantityOf(p.id) })),
    price ?? 0,
  );

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-6">
      <Card title="Komplet">
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            label="Naziv"
            required
            value={values.name}
            onValue={(v) => set("name", v)}
            error={errors.name}
            max={LIMITS.BUNDLE_NAME_MAX}
          />
          <TextField
            label="Interna oznaka (slug)"
            value={values.slug}
            onValue={(v) => set("slug", v)}
            error={errors.slug}
            max={LIMITS.SLUG_MAX}
            hint="Prazno = automatski iz naziva."
          />
          <TextareaField
            className="sm:col-span-2"
            label="Opis"
            rows={3}
            value={values.description}
            onValue={(v) => set("description", v)}
            error={errors.description}
            max={LIMITS.DESCRIPTION_MAX}
          />
          <div className="sm:col-span-2">
            <ImageField
              label="Fotografija"
              value={values.imageUrl}
              onValue={(v) => set("imageUrl", v)}
              error={errors.imageUrl}
              hint="Prazno = fotografija prvog proizvoda."
            />
          </div>
        </div>
      </Card>
      <Card title="Proizvodi i cijena">
        <div className="space-y-5">
          <ProductPicker
            label="Dodaj proizvode"
            max={LIMITS.BUNDLE_ITEMS_MAX}
            selected={selected}
            error={errors.items}
            onChange={(next) => {
              products.remember(next);
              set(
                "items",
                next.map((p) => ({ productId: p.id, quantity: quantityOf(p.id) })),
              );
            }}
            renderExtra={(product) => (
              <SelectField
                className="w-28"
                label="Količina"
                value={String(quantityOf(product.id))}
                onValue={(v) =>
                  set(
                    "items",
                    values.items.map((i) =>
                      i.productId === product.id ? { ...i, quantity: Number(v) } : i,
                    ),
                  )
                }
                options={QUANTITIES.map((q) => ({ value: q, label: q }))}
              />
            )}
          />
          <TextField
            className="sm:max-w-xs"
            label="Cijena kompleta (KM)"
            required
            inputMode="decimal"
            value={values.price}
            onValue={(v) => set("price", v)}
            error={errors.price}
          />
          <p role="status" data-testid="bundle-saving" className="text-[15px]">
            Zbir pojedinačnih cijena: <strong>{formatKM(sum)}</strong>
            {price !== null && sum > 0 && (
              <>
                {" · "}
                {saving > 0 ? (
                  <strong>Kupac štedi {formatKM(saving)}</strong>
                ) : (
                  <strong className="text-sale">Cijena kompleta mora biti niža od zbira</strong>
                )}
              </>
            )}
          </p>
        </div>
      </Card>
      <Card title="Prikaz">
        <PeriodFields
          startsAt={values.startsAt}
          endsAt={values.endsAt}
          errors={errors}
          onChange={set}
        />
        <div className="mt-3">
          <CheckboxField
            label="Uključen"
            checked={values.active}
            onChecked={(v) => set("active", v)}
          />
        </div>
      </Card>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Čuvam…" : "Sačuvaj komplet"}
      </Button>
    </form>
  );
}
