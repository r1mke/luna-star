"use client";

import { useRouter } from "next/navigation";

import { createCategoryAction, updateCategoryAction } from "@/app/admin/(panel)/kategorije/actions";
import { Button } from "@/components/ui";
import { flattenCategories, subtreeIds } from "@/domain/category-rules";
import { slugify } from "@/domain/slug";
import { LIMITS } from "@/shared/limits";
import { categoryFormSchema, type CategoryFormInput } from "@/shared/schemas/category-admin";

import { CheckboxField, SelectField, TextField, TextareaField } from "./fields";
import { ImageField } from "./image-field";
import { Card } from "./page-shell";
import { SeoFields } from "./seo-fields";
import { useAdminForm } from "./use-admin-form";

const EMPTY: CategoryFormInput = {
  name: "",
  slug: "",
  parentId: "",
  description: "",
  seoTitle: "",
  seoDescription: "",
  imageUrl: "",
  isVisible: true,
  exchangeable: true,
  sizeSystemId: "",
};

export function CategoryForm({
  categoryId,
  initial = EMPTY,
  categories,
  sizeSystems,
  siteUrl,
}: {
  categoryId?: string;
  initial?: CategoryFormInput;
  categories: { id: string; parentId: string | null; name: string; position: number }[];
  sizeSystems: { id: string; name: string }[];
  siteUrl: string;
}) {
  const router = useRouter();
  const { formRef, onSubmit, values, set, errors, pending } = useAdminForm<
    CategoryFormInput,
    unknown
  >({
    schema: categoryFormSchema,
    initial,
    action: (v) =>
      categoryId ? updateCategoryAction({ ...v, id: categoryId }) : createCategoryAction(v),
    onSuccess: () => {
      if (!categoryId) router.push("/admin/kategorije");
    },
    resetOnSuccess: !categoryId,
  });
  // A category can't be moved under itself; the server checks this too.
  const own = new Set(categoryId ? subtreeIds(categories, categoryId) : []);
  const slug = values.slug.trim() || slugify(values.name) || "naziv-kategorije";

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-6">
      <Card title="Osnovni podaci">
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            label="Naziv"
            required
            value={values.name}
            onValue={(v) => set("name", v)}
            error={errors.name}
            max={LIMITS.CATEGORY_NAME_MAX}
          />
          <SelectField
            label="Nadređena kategorija"
            value={values.parentId}
            onValue={(v) => set("parentId", v)}
            error={errors.parentId}
            placeholder="Nema (glavna kategorija)"
            options={flattenCategories(categories)
              .filter((c) => !own.has(c.id))
              .map((c) => ({ value: c.id, label: `${"— ".repeat(c.depth)}${c.name}` }))}
          />
          <SelectField
            label="Podrazumijevani tip veličina"
            value={values.sizeSystemId}
            onValue={(v) => set("sizeSystemId", v)}
            error={errors.sizeSystemId}
            placeholder="Nije određen"
            hint="Predlaže se kod dodavanja proizvoda."
            options={sizeSystems.map((s) => ({ value: s.id, label: s.name }))}
          />
          <div>
            <CheckboxField
              label="Vidljiva u shopu"
              checked={values.isVisible}
              onChecked={(v) => set("isVisible", v)}
            />
            <CheckboxField
              label="Artikli se mogu zamijeniti"
              hint="Isključite npr. za donji veš."
              checked={values.exchangeable}
              onChecked={(v) => set("exchangeable", v)}
            />
          </div>
          <div className="sm:col-span-2">
            <ImageField
              label="Fotografija"
              value={values.imageUrl}
              onValue={(v) => set("imageUrl", v)}
              error={errors.imageUrl}
              hint="Za pločicu na početnoj. Prazno = fotografija prvog proizvoda."
            />
          </div>
        </div>
      </Card>
      <Card title="Google i adresa stranice">
        <div className="space-y-4">
          <TextareaField
            label="SEO tekst"
            value={values.description}
            onValue={(v) => set("description", v)}
            error={errors.description}
            max={LIMITS.DESCRIPTION_MAX}
            hint="Prikazuje se na stranici kategorije."
          />
          <TextField
            label="Adresa stranice"
            value={values.slug}
            onValue={(v) => set("slug", v)}
            error={errors.slug}
            max={LIMITS.SLUG_MAX}
            hint={
              categoryId
                ? "Pažnja: promjena adrese prekida stare linkove."
                : `Prazno = automatski iz naziva (${slug}).`
            }
          />
          <SeoFields
            title={values.seoTitle}
            description={values.seoDescription}
            fallbackTitle={values.name}
            fallbackDescription={values.description}
            path={`/kategorija/${slug}`}
            siteUrl={siteUrl}
            errors={errors}
            onChange={set}
          />
        </div>
      </Card>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Čuvam…" : "Sačuvaj"}
      </Button>
    </form>
  );
}
