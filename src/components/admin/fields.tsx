import type { ComponentProps, ReactNode } from "react";

import { FieldError, Input, Label, cn } from "@/components/ui";

/** Labelled admin form controls. `error` is linked through aria-describedby. */
type FieldProps = { id: string; label: string; error?: string; hint?: string; required?: boolean };

function Field({
  id,
  label,
  error,
  hint,
  required,
  children,
}: FieldProps & { children: ReactNode }) {
  return (
    <div className="min-w-0">
      <Label htmlFor={id} required={required}>
        {label}
      </Label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">
          {hint}
        </p>
      )}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

const describedBy = ({ id, error, hint }: FieldProps) =>
  error ? `${id}-error` : hint ? `${id}-hint` : undefined;

const control =
  "w-full rounded-sm border bg-white px-3 text-base text-navy focus-visible:border-navy";

export function TextField({
  id,
  label,
  error,
  hint,
  required,
  ...props
}: FieldProps & Omit<ComponentProps<"input">, "id">) {
  const field = { id, label, error, hint, required };
  return (
    <Field {...field}>
      <Input
        id={id}
        required={required}
        errorId={error ? `${id}-error` : undefined}
        aria-describedby={hint && !error ? `${id}-hint` : undefined}
        {...props}
      />
    </Field>
  );
}

export function TextArea({
  id,
  label,
  error,
  hint,
  required,
  className,
  ...props
}: FieldProps & Omit<ComponentProps<"textarea">, "id">) {
  const field = { id, label, error, hint, required };
  return (
    <Field {...field}>
      <textarea
        id={id}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(field)}
        className={cn(control, "min-h-24 py-2", error ? "border-sale" : "border-line", className)}
        {...props}
      />
    </Field>
  );
}

export function SelectField({
  id,
  label,
  error,
  hint,
  required,
  children,
  ...props
}: FieldProps & Omit<ComponentProps<"select">, "id">) {
  const field = { id, label, error, hint, required };
  return (
    <Field {...field}>
      <select
        id={id}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(field)}
        className={cn(control, "min-h-11", error ? "border-sale" : "border-line")}
        {...props}
      >
        {children}
      </select>
    </Field>
  );
}

export function CheckboxField({
  label,
  ...props
}: { label: string } & Omit<ComponentProps<"input">, "type">) {
  return (
    <label className="flex min-h-11 items-center gap-3 text-sm text-navy">
      <input type="checkbox" className="size-5 accent-navy" {...props} />
      {label}
    </label>
  );
}

/** `<option>`s for a value → label map. */
export function Options<T extends string>({
  labels,
  values,
}: {
  labels: Record<T, string>;
  values?: readonly T[];
}) {
  return (values ?? (Object.keys(labels) as T[])).map((value) => (
    <option key={value} value={value}>
      {labels[value]}
    </option>
  ));
}
