"use client";

import { useId, type ReactNode } from "react";

import { Button, FieldError } from "@/components/ui";
import type { PickerProduct } from "@/server/admin/products-queries";
import { LIMITS } from "@/shared/limits";
import { HERO_MAX_SLIDES, PRODUCT_GRID_MAX, TRUST_ICONS } from "@/shared/schemas/homepage";
import type { SectionType } from "@/shared/schemas/homepage-admin";

import { SelectField, TextField, TextareaField, type Option } from "./fields";
import { ImageField } from "./image-field";
import { ProductPicker } from "./product-picker";
import { usePicked } from "./use-picked";

type Item = Record<string, unknown>;
type Props = {
  config: Item;
  errors: Record<string, string>;
  /** `path` is the changed key inside the config; its errors are cleared. */
  onChange: (patch: Item, path: string) => void;
};

const str = (value: unknown) =>
  typeof value === "string" ? value : typeof value === "number" ? String(value) : "";
const items = (value: unknown): Item[] => (Array.isArray(value) ? (value as Item[]) : []);
const strings = (value: unknown): string[] => (Array.isArray(value) ? value.map(str) : []);
/** Empty stays "" (the schema's default applies). */
const numeric = (value: string) => (/^\d+$/.test(value.trim()) ? Number(value) : value);

const TRUST_ICON_LABELS: Record<(typeof TRUST_ICONS)[number], string> = {
  truck: "Kamion (dostava)",
  cash: "Novac (pouzeće)",
  exchange: "Strelice (zamjena)",
  store: "Radnja",
};

/** Fields of the config of each section type; validated by the shop's own schemas. */
export function SectionConfigFields({
  type,
  categories,
  initialProducts,
  ...props
}: Props & { type: SectionType; categories: Option[]; initialProducts: PickerProduct[] }) {
  switch (type) {
    case "PROMO_BAR":
      return <PromoBarFields {...props} />;
    case "HERO":
      return <HeroFields {...props} />;
    case "CATEGORIES":
      return <CategoriesFields {...props} categories={categories} />;
    case "PRODUCT_GRID":
      return <GridFields {...props} categories={categories} initialProducts={initialProducts} />;
    case "PROMO_BANNER":
      return <BannerFields {...props} />;
    case "BUNDLES":
      return <LimitField {...props} max={6} fallback={3} />;
    case "TRUST_BAR":
      return <TrustFields {...props} />;
  }
}

function LimitField({
  config,
  errors,
  onChange,
  max,
  fallback,
}: Props & { max: number; fallback: number }) {
  return (
    <TextField
      className="sm:max-w-xs"
      label="Najviše za prikaz"
      inputMode="numeric"
      value={str(config.limit ?? fallback)}
      onValue={(v) => onChange({ limit: numeric(v) }, "limit")}
      error={errors["config.limit"]}
      hint={`Od 1 do ${max}.`}
    />
  );
}

/** Repeated group with add, remove and order buttons. */
function Repeater<T>({
  list,
  max,
  min = 1,
  itemName,
  addLabel,
  empty,
  onList,
  error,
  children,
}: {
  list: T[];
  max: number;
  min?: number;
  itemName: string;
  addLabel: string;
  empty: T;
  onList: (list: T[]) => void;
  error?: string;
  children: (item: T, index: number, replace: (item: T) => void) => ReactNode;
}) {
  const id = useId();
  function swap(a: number, b: number) {
    const next = [...list];
    [next[a], next[b]] = [next[b]!, next[a]!];
    onList(next);
  }
  return (
    <div className="space-y-5">
      {list.map((item, i) => (
        <fieldset key={i} className="min-w-0 rounded-sm border border-line p-4">
          <legend className="px-1 text-sm font-semibold">
            {itemName} {i + 1}
          </legend>
          {children(item, i, (next) => onList(list.map((x, j) => (j === i ? next : x))))}
          <div className="mt-3 flex flex-wrap gap-1">
            <Button
              variant="ghost"
              className="w-11 px-0!"
              aria-label={`Pomjeri gore: ${itemName} ${i + 1}`}
              disabled={i === 0}
              onClick={() => swap(i, i - 1)}
            >
              ↑
            </Button>
            <Button
              variant="ghost"
              className="w-11 px-0!"
              aria-label={`Pomjeri dolje: ${itemName} ${i + 1}`}
              disabled={i === list.length - 1}
              onClick={() => swap(i, i + 1)}
            >
              ↓
            </Button>
            <Button
              variant="ghost"
              className="text-sale!"
              aria-label={`Ukloni: ${itemName} ${i + 1}`}
              disabled={list.length <= min}
              onClick={() => onList(list.filter((_, j) => j !== i))}
            >
              Ukloni
            </Button>
          </div>
        </fieldset>
      ))}
      <FieldError id={`${id}-error`} message={error} />
      <Button
        variant="outline"
        aria-describedby={error ? `${id}-error` : undefined}
        disabled={list.length >= max}
        onClick={() => onList([...list, empty])}
      >
        {addLabel}
      </Button>
    </div>
  );
}

function PromoBarFields({ config, errors, onChange }: Props) {
  return (
    <Repeater
      list={strings(config.messages)}
      max={5}
      itemName="Poruka"
      addLabel="Dodaj poruku"
      empty=""
      error={errors["config.messages"]}
      onList={(messages) => onChange({ messages }, "messages")}
    >
      {(message, i, replace) => (
        <TextField
          label={`Tekst poruke ${i + 1}`}
          value={message}
          onValue={replace}
          error={errors[`config.messages.${i}`]}
          max={120}
        />
      )}
    </Repeater>
  );
}

function HeroFields({ config, errors, onChange }: Props) {
  return (
    <Repeater
      list={items(config.slides)}
      max={HERO_MAX_SLIDES}
      itemName="Slajd"
      addLabel="Dodaj slajd"
      empty={{ title: "", imageDesktop: "" }}
      error={errors["config.slides"]}
      onList={(slides) => onChange({ slides }, "slides")}
    >
      {(slide, i, replace) => {
        const field = (key: string) => ({
          value: str(slide[key]),
          onValue: (v: string) => replace({ ...slide, [key]: v }),
          error: errors[`config.slides.${i}.${key}`],
        });
        return (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Naslov"
              required
              {...field("title")}
              max={LIMITS.HOMEPAGE_TITLE_MAX}
            />
            <TextField label="Mali tekst iznad naslova" {...field("eyebrow")} max={80} />
            <TextareaField
              className="sm:col-span-2"
              label="Podnaslov"
              rows={2}
              {...field("subtitle")}
              max={300}
            />
            <TextField label="Tekst dugmeta" {...field("ctaLabel")} max={40} />
            <TextField label="Link dugmeta" placeholder="/akcija" {...field("ctaHref")} />
            <TextField label="Tekst drugog dugmeta" {...field("secondaryCtaLabel")} max={40} />
            <TextField label="Link drugog dugmeta" {...field("secondaryCtaHref")} />
            <ImageField label="Fotografija" required {...field("imageDesktop")} />
            <ImageField
              label="Fotografija za telefon"
              hint="Prazno = ista fotografija."
              {...field("imageMobile")}
            />
            <TextField
              className="sm:col-span-2"
              label="Opis fotografije"
              {...field("imageAlt")}
              max={LIMITS.IMAGE_ALT_MAX}
            />
          </div>
        );
      }}
    </Repeater>
  );
}

function CategoriesFields({
  config,
  errors,
  onChange,
  categories,
}: Props & { categories: Option[] }) {
  return (
    <Repeater
      list={strings(config.categorySlugs)}
      max={12}
      min={0}
      itemName="Pločica"
      addLabel="Dodaj kategoriju"
      empty=""
      error={errors["config.categorySlugs"]}
      onList={(categorySlugs) => onChange({ categorySlugs }, "categorySlugs")}
    >
      {(slug, i, replace) => (
        <SelectField
          label={`Kategorija ${i + 1}`}
          value={slug}
          onValue={replace}
          placeholder="Odaberite kategoriju"
          options={categories}
          error={errors[`config.categorySlugs.${i}`]}
        />
      )}
    </Repeater>
  );
}

function GridFields({
  config,
  errors,
  onChange,
  categories,
  initialProducts,
}: Props & { categories: Option[]; initialProducts: PickerProduct[] }) {
  const products = usePicked(initialProducts);
  const source = str(config.source);
  return (
    <div className="space-y-5">
      <SelectField
        className="sm:max-w-sm"
        label="Koji proizvodi"
        value={source}
        onValue={(v) => onChange({ source: v }, "source")}
        error={errors["config.source"]}
        options={[
          { value: "new", label: "Novo" },
          { value: "sale", label: "Na sniženju" },
          { value: "featured", label: "Istaknuto" },
          { value: "category", label: "Iz kategorije" },
          { value: "manual", label: "Ručno odabrani" },
        ]}
      />
      {source === "category" && (
        <SelectField
          className="sm:max-w-sm"
          label="Kategorija"
          required
          value={str(config.categorySlug)}
          onValue={(v) => onChange({ categorySlug: v }, "categorySlug")}
          placeholder="Odaberite kategoriju"
          options={categories}
          error={errors["config.categorySlug"]}
        />
      )}
      {source === "manual" && (
        <ProductPicker
          label="Dodaj proizvode"
          ordered
          max={PRODUCT_GRID_MAX}
          selected={products.byIds(strings(config.productIds))}
          error={errors["config.productIds"]}
          onChange={(next) => {
            products.remember(next);
            onChange({ productIds: next.map((p) => p.id) }, "productIds");
          }}
        />
      )}
      <LimitField
        config={config}
        errors={errors}
        onChange={onChange}
        max={PRODUCT_GRID_MAX}
        fallback={8}
      />
    </div>
  );
}

function BannerFields({ config, errors, onChange }: Props) {
  const field = (key: string) => ({
    value: str(config[key]),
    onValue: (v: string) => onChange({ [key]: v }, key),
    error: errors[`config.${key}`],
  });
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextField
        className="sm:col-span-2"
        label="Mali tekst iznad naslova"
        {...field("eyebrow")}
        max={80}
      />
      <TextareaField
        className="sm:col-span-2"
        label="Tekst"
        required
        rows={3}
        {...field("text")}
        max={300}
      />
      <TextField label="Tekst dugmeta" {...field("ctaLabel")} max={40} />
      <TextField label="Link dugmeta" placeholder="/akcija" {...field("ctaHref")} />
    </div>
  );
}

function TrustFields({ config, errors, onChange }: Props) {
  return (
    <Repeater
      list={items(config.items)}
      max={6}
      itemName="Stavka"
      addLabel="Dodaj stavku"
      empty={{ icon: "truck", text: "" }}
      error={errors["config.items"]}
      onList={(next) => onChange({ items: next }, "items")}
    >
      {(item, i, replace) => {
        const field = (key: string) => ({
          value: str(item[key]),
          onValue: (v: string) => replace({ ...item, [key]: v }),
          error: errors[`config.items.${i}.${key}`],
        });
        return (
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              label="Ikona"
              placeholder="Bez ikone"
              {...field("icon")}
              options={TRUST_ICONS.map((icon) => ({ value: icon, label: TRUST_ICON_LABELS[icon] }))}
            />
            <TextField label="Tekst" required {...field("text")} max={80} />
            <TextField
              className="sm:col-span-2"
              label="Dodatni opis"
              {...field("description")}
              max={200}
            />
          </div>
        );
      }}
    </Repeater>
  );
}
