"use client";

import { useRouter } from "next/navigation";

import { createProductAction, updateProductAction } from "@/app/admin/(panel)/proizvodi/actions";
import { Button } from "@/components/ui";
import { bannedWordHits, describeBannedWords } from "@/domain/banned-words";
import { flattenCategories } from "@/domain/category-rules";
import { slugify } from "@/domain/slug";
import { LIMITS } from "@/shared/limits";
import { productFormSchema, type ProductFormInput } from "@/shared/schemas/product-admin";

import { CheckboxField, SelectField, TextField, TextareaField } from "./fields";
import { Callout, Card } from "./page-shell";
import { SeoFields } from "./seo-fields";
import { useAdminForm } from "./use-admin-form";

type CategoryOption = {
  id: string;
  parentId: string | null;
  name: string;
  position: number;
  sizeSystemId: string | null;
};

const EMPTY: ProductFormInput = {
  name: "",
  slug: "",
  description: "",
  categoryId: "",
  sizeSystemId: "",
  price: "",
  isFeatured: false,
  isNew: true,
  composition: "",
  careInstructions: "",
  seoTitle: "",
  seoDescription: "",
};

/** Basic product data. New products are saved as a draft, then colours and photos follow. */
export function ProductForm({
  productId,
  initial = EMPTY,
  published = false,
  sizeSystemLocked = false,
  categories,
  sizeSystems,
  bannedWords,
  siteUrl,
}: {
  productId?: string;
  initial?: ProductFormInput;
  published?: boolean;
  /** Colours exist: their sizes belong to the current size system. */
  sizeSystemLocked?: boolean;
  categories: CategoryOption[];
  sizeSystems: { id: string; name: string }[];
  bannedWords: string[];
  siteUrl: string;
}) {
  const router = useRouter();
  const { formRef, onSubmit, values, set, errors, pending } = useAdminForm<
    ProductFormInput,
    { id?: string; slug: string }
  >({
    schema: productFormSchema,
    initial,
    action: (values) =>
      productId ? updateProductAction({ ...values, id: productId }) : createProductAction(values),
    onSuccess: (data) => {
      if (!productId) router.push(`/admin/proizvodi/${data.id}`);
    },
    resetOnSuccess: !productId,
  });
  const slug = values.slug.trim() || slugify(values.name) || "naziv-proizvoda";
  const hits = bannedWordHits(values, bannedWords);

  function setCategory(categoryId: string) {
    set("categoryId", categoryId);
    const system = categories.find((c) => c.id === categoryId)?.sizeSystemId;
    if (system && !sizeSystemLocked) set("sizeSystemId", system);
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-6">
      {hits.length > 0 && (
        <Callout role="status">
          <strong>Zabranjene riječi:</strong> {describeBannedWords(hits)}.{" "}
          {published
            ? "Proizvod je objavljen i neće se moći sačuvati dok ih ne uklonite."
            : "Proizvod se neće moći objaviti dok ih ne uklonite."}
        </Callout>
      )}
      <Card title="Osnovni podaci">
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            className="sm:col-span-2"
            label="Naziv"
            required
            value={values.name}
            onValue={(v) => set("name", v)}
            error={errors.name}
            max={LIMITS.PRODUCT_NAME_MAX}
          />
          <SelectField
            label="Kategorija"
            required
            value={values.categoryId}
            onValue={setCategory}
            error={errors.categoryId}
            placeholder="Odaberite kategoriju"
            options={flattenCategories(categories).map((c) => ({
              value: c.id,
              label: `${"— ".repeat(c.depth)}${c.name}`,
            }))}
          />
          <SelectField
            label="Tip veličina"
            required
            value={values.sizeSystemId}
            onValue={(v) => set("sizeSystemId", v)}
            error={errors.sizeSystemId}
            placeholder="Odaberite tip veličina"
            disabled={sizeSystemLocked}
            hint={
              sizeSystemLocked
                ? "Mijenja se samo dok proizvod nema boja."
                : "Npr. S–XXL ili brojevi."
            }
            options={sizeSystems.map((s) => ({ value: s.id, label: s.name }))}
          />
          <TextField
            label="Cijena (KM)"
            required
            inputMode="decimal"
            placeholder="39,90"
            value={values.price}
            onValue={(v) => set("price", v)}
            error={errors.price}
            hint="Redovna cijena; popusti se dodaju u Sniženjima."
          />
          <div className="flex flex-wrap gap-x-8 sm:pt-6">
            <CheckboxField
              label="Istaknuto"
              checked={values.isFeatured}
              onChecked={(v) => set("isFeatured", v)}
            />
            <CheckboxField label="Novo" checked={values.isNew} onChecked={(v) => set("isNew", v)} />
          </div>
          <TextareaField
            className="sm:col-span-2"
            label="Opis"
            value={values.description}
            onValue={(v) => set("description", v)}
            error={errors.description}
            max={LIMITS.DESCRIPTION_MAX}
          />
          <TextField
            label="Sastav"
            placeholder="100% pamuk"
            value={values.composition}
            onValue={(v) => set("composition", v)}
            error={errors.composition}
            max={LIMITS.COMPOSITION_MAX}
          />
          <TextareaField
            label="Održavanje"
            rows={2}
            value={values.careInstructions}
            onValue={(v) => set("careInstructions", v)}
            error={errors.careInstructions}
            max={LIMITS.CARE_INSTRUCTIONS_MAX}
          />
        </div>
      </Card>
      <Card title="Google i adresa stranice">
        <div className="space-y-4">
          <TextField
            label="Adresa stranice"
            value={values.slug}
            onValue={(v) => set("slug", v)}
            error={errors.slug}
            max={LIMITS.SLUG_MAX}
            hint={
              published
                ? "Pažnja: promjena adrese objavljenog proizvoda prekida stare linkove."
                : `Prazno = automatski iz naziva (${slug}).`
            }
          />
          <SeoFields
            title={values.seoTitle}
            description={values.seoDescription}
            fallbackTitle={values.name}
            fallbackDescription={values.description}
            path={`/proizvod/${slug}`}
            siteUrl={siteUrl}
            errors={errors}
            onChange={set}
          />
        </div>
      </Card>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Čuvam…" : productId ? "Sačuvaj podatke" : "Sačuvaj i dodaj boje"}
      </Button>
    </form>
  );
}
