"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  createSectionAction,
  previewSectionAction,
  updateSectionAction,
} from "@/app/admin/(panel)/pocetna/actions";
import { Button } from "@/components/ui";
import type { HomepagePreview } from "@/server/admin/homepage";
import type { PickerProduct } from "@/server/admin/products-queries";
import { LIMITS } from "@/shared/limits";
import { sectionFormSchema, type SectionFormInput } from "@/shared/schemas/homepage-admin";

import { useRunAction } from "./action-button";
import { CheckboxField, PeriodFields, SelectField, TextField, type Option } from "./fields";
import { HomepagePreviewView } from "./homepage-preview";
import { Card } from "./page-shell";
import { SectionConfigFields } from "./section-config-fields";
import { useAdminForm } from "./use-admin-form";

/** Editor of one homepage section, with "Pregled kao kupac" for unsaved changes. */
export function SectionForm({
  sectionId,
  initial,
  initialProducts = [],
  categories,
  discounts,
}: {
  sectionId?: string;
  initial: SectionFormInput;
  initialProducts?: PickerProduct[];
  /** Values are slugs. */
  categories: Option[];
  discounts: Option[];
}) {
  const router = useRouter();
  const { formRef, onSubmit, values, set, setValues, clearErrors, errors, validate, pending } =
    useAdminForm<SectionFormInput, unknown>({
      schema: sectionFormSchema,
      initial,
      action: (v) =>
        sectionId ? updateSectionAction({ id: sectionId, section: v }) : createSectionAction(v),
      onSuccess: () => {
        if (!sectionId) router.push("/admin/pocetna");
      },
      resetOnSuccess: !sectionId,
    });
  const previewRun = useRunAction();
  const [preview, setPreview] = useState<{ key: string; data: HomepagePreview } | null>(null);
  const key = JSON.stringify(values);
  const { type } = values;

  function showPreview() {
    if (!validate()) return;
    previewRun.run(
      () => previewSectionAction({ id: sectionId ?? null, section: values }),
      (data) => setPreview({ key, data }),
    );
  }

  return (
    <>
      <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-6">
        <Card title="Sadržaj">
          <div className="space-y-5">
            {type !== "PROMO_BAR" && type !== "TRUST_BAR" && type !== "HERO" && (
              <TextField
                label="Naslov sekcije"
                value={values.title}
                onValue={(v) => set("title", v)}
                error={errors.title}
                max={LIMITS.HOMEPAGE_TITLE_MAX}
              />
            )}
            <SectionConfigFields
              type={type}
              config={values.config}
              errors={errors}
              categories={categories}
              initialProducts={initialProducts}
              onChange={(patch, path) => {
                setValues((prev) => ({ ...prev, config: { ...prev.config, ...patch } }));
                clearErrors(`config.${path}`);
              }}
            />
          </div>
        </Card>
        <Card title="Prikaz">
          <div className="space-y-4">
            {type === "PROMO_BANNER" && (
              <SelectField
                label="Povezano sniženje"
                value={values.discountId}
                onValue={(v) => set("discountId", v)}
                error={errors.discountId}
                placeholder="Nije povezan"
                hint="Povezan baner se prikazuje samo dok sniženje važi."
                options={discounts}
              />
            )}
            <PeriodFields
              startsAt={values.startsAt}
              endsAt={values.endsAt}
              errors={errors}
              onChange={set}
            />
            <CheckboxField
              label="Uključena"
              checked={values.enabled}
              onChecked={(v) => set("enabled", v)}
            />
          </div>
        </Card>
        <div className="flex flex-wrap gap-3">
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? "Čuvam…" : "Sačuvaj sekciju"}
          </Button>
          <Button size="lg" variant="outline" onClick={showPreview} disabled={previewRun.pending}>
            {previewRun.pending ? "Pripremam…" : "Pregled kao kupac"}
          </Button>
        </div>
      </form>
      {preview && (
        <section
          aria-label="Pregled početne"
          className="mt-8"
          // Links in the preview must not lead away from unsaved changes.
          onClickCapture={(e) => {
            if ((e.target as HTMLElement).closest("a")) e.preventDefault();
          }}
        >
          <p role="status" className="mb-3 text-[15px] text-muted">
            {preview.key === key
              ? "Ovako će početna izgledati kad se sekcija prikazuje. Pregled ne čuva izmjene."
              : "Podaci su promijenjeni nakon ovog pregleda. Osvježite pregled."}
          </p>
          <HomepagePreviewView preview={preview.data} />
        </section>
      )}
    </>
  );
}
