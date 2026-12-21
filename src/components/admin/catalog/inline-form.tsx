"use client";

import { useId } from "react";

import { Button, FieldError, Input, Label } from "@/components/ui";
import type { ActionResult } from "@/server/admin/catalog-action";
import { idSchema } from "@/shared/schemas/admin-common";
import {
  colorFormSchema,
  sizeFormSchema,
  sizeSystemFormSchema,
} from "@/shared/schemas/category-admin";
import { bannedWordSchema } from "@/shared/schemas/discount-admin";
import { z } from "@/shared/validation/messages";

import { useAdminForm } from "./use-admin-form";

/** Schemas can't be passed from a server component, so forms name them. */
const SCHEMAS = {
  name: sizeSystemFormSchema,
  label: sizeFormSchema,
  word: bannedWordSchema,
} as const;

/** One-field form: adds a record, or renames one when `initial` is given. */
export function InlineForm({
  field,
  label,
  action,
  extra,
  initial,
  submitLabel,
}: {
  field: keyof typeof SCHEMAS;
  label: string;
  action: (input: Record<string, string>) => Promise<ActionResult>;
  /** Sent along with the field, e.g. the id. */
  extra?: Record<string, string>;
  initial?: string;
  submitLabel: string;
}) {
  const id = useId();
  const isNew = initial === undefined;
  const { formRef, onSubmit, values, set, errors, pending, dirty } = useAdminForm<
    Record<string, string>,
    unknown
  >({
    schema: SCHEMAS[field],
    initial: { [field]: initial ?? "" },
    action: (v) => action({ ...extra, ...v }),
    resetOnSuccess: isNew,
  });
  const error = errors[field];
  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="min-w-0 flex-1">
      {isNew && <Label htmlFor={id}>{label}</Label>}
      <div className="flex flex-wrap gap-2">
        <div className="min-w-32 flex-1 sm:max-w-sm">
          <Input
            id={id}
            aria-label={isNew ? undefined : label}
            value={values[field] ?? ""}
            onChange={(e) => set(field, e.target.value)}
            errorId={error ? `${id}-error` : undefined}
          />
        </div>
        {(isNew || dirty) && (
          <Button type="submit" variant={isNew ? "primary" : "outline"} disabled={pending}>
            {submitLabel}
          </Button>
        )}
      </div>
      <FieldError id={`${id}-error`} message={error} />
    </form>
  );
}

const colorSchema = z.intersection(colorFormSchema, z.object({ id: idSchema.optional() }));

/** Name and shade of a colour. */
export function ColorForm({
  action,
  color,
}: {
  action: (input: Record<string, string>) => Promise<ActionResult>;
  color?: { id: string; name: string; hex: string };
}) {
  const id = useId();
  const { formRef, onSubmit, values, set, errors, pending, dirty } = useAdminForm<
    { name: string; hex: string },
    unknown
  >({
    schema: colorSchema,
    initial: { name: color?.name ?? "", hex: color?.hex ?? "#16213A" },
    action: (v) => action(color ? { ...v, id: color.id } : v),
    resetOnSuccess: !color,
  });
  const suffix = color ? `: ${color.name}` : "";
  const isHex = /^#[0-9A-Fa-f]{6}$/.test(values.hex);
  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      noValidate
      className="w-full sm:w-auto sm:min-w-0 sm:flex-1"
    >
      <div className="flex flex-wrap gap-2">
        <input
          type="color"
          aria-label={`Nijansa${suffix}`}
          value={isHex ? values.hex : "#000000"}
          onChange={(e) => set("hex", e.target.value.toUpperCase())}
          className="size-11 shrink-0 cursor-pointer rounded-sm border border-line bg-white p-1"
        />
        <div className="w-28">
          <Input
            aria-label={`Kod boje${suffix}`}
            value={values.hex}
            onChange={(e) => set("hex", e.target.value)}
            errorId={errors.hex ? `${id}-hex` : undefined}
          />
        </div>
        <div className="min-w-32 flex-1 sm:max-w-xs">
          <Input
            aria-label={color ? `Naziv boje${suffix}` : "Naziv nove boje"}
            placeholder={color ? undefined : "Nova boja"}
            value={values.name}
            onChange={(e) => set("name", e.target.value)}
            errorId={errors.name ? `${id}-name` : undefined}
          />
        </div>
        {(!color || dirty) && (
          <Button type="submit" variant={color ? "outline" : "primary"} disabled={pending}>
            {color ? "Sačuvaj" : "Dodaj boju"}
          </Button>
        )}
      </div>
      <FieldError id={`${id}-hex`} message={errors.hex} />
      <FieldError id={`${id}-name`} message={errors.name} />
    </form>
  );
}
