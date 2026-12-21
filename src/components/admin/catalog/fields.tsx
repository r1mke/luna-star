"use client";

import { useId, type ComponentProps, type ReactNode } from "react";

import { FieldError, Input, Label, cn } from "@/components/ui";

const control =
  "min-h-11 w-full rounded-sm border border-line bg-white px-3 text-base text-navy focus-visible:border-navy";

type Common = {
  label: string;
  error?: string;
  hint?: ReactNode;
  required?: boolean;
  /** Shows a character counter. */
  max?: number;
  className?: string;
};

/** Ids are generated: Next.js keeps left pages in the DOM, fixed ids would collide. */
function useField(error: string | undefined, hint: ReactNode) {
  const id = useId();
  const errorId = error ? `${id}-error` : undefined;
  const hintId = hint ? `${id}-hint` : undefined;
  return { id, errorId, hintId, describedBy: cn(hintId, errorId) || undefined };
}

function Below({
  field,
  error,
  hint,
  length,
  max,
}: {
  field: ReturnType<typeof useField>;
  error?: string;
  hint?: ReactNode;
  length?: number;
  max?: number;
}) {
  return (
    <>
      {(hint || max !== undefined) && (
        <div className="mt-1.5 flex justify-between gap-4 text-sm text-muted">
          <span id={field.hintId}>{hint}</span>
          {max !== undefined && (
            <span className={cn("shrink-0", (length ?? 0) > max && "font-semibold text-sale")}>
              {length}/{max}
            </span>
          )}
        </div>
      )}
      {error && <FieldError id={field.errorId!} message={error} />}
    </>
  );
}

export function TextField({
  label,
  error,
  hint,
  required,
  max,
  className,
  value,
  onValue,
  ...props
}: Common & { value: string; onValue: (value: string) => void } & Omit<
    ComponentProps<"input">,
    "value" | "onChange" | "max"
  >) {
  const field = useField(error, hint);
  return (
    <div className={className}>
      <Label htmlFor={field.id} required={required}>
        {label}
      </Label>
      <Input
        {...props}
        id={field.id}
        value={value}
        onChange={(e) => onValue(e.target.value)}
        errorId={field.errorId}
        aria-describedby={field.hintId}
        aria-required={required}
      />
      <Below field={field} error={error} hint={hint} length={value.trim().length} max={max} />
    </div>
  );
}

export function TextareaField({
  label,
  error,
  hint,
  required,
  max,
  className,
  value,
  onValue,
  rows = 5,
}: Common & { value: string; onValue: (value: string) => void; rows?: number }) {
  const field = useField(error, hint);
  return (
    <div className={className}>
      <Label htmlFor={field.id} required={required}>
        {label}
      </Label>
      <textarea
        id={field.id}
        rows={rows}
        value={value}
        onChange={(e) => onValue(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={field.describedBy}
        aria-required={required}
        className={cn(control, "py-2.5", error && "border-sale")}
      />
      <Below field={field} error={error} hint={hint} length={value.trim().length} max={max} />
    </div>
  );
}

export type Option = { value: string; label: string };

export function SelectField({
  label,
  error,
  hint,
  required,
  className,
  value,
  onValue,
  options,
  placeholder,
  disabled,
}: Omit<Common, "max"> & {
  value: string;
  onValue: (value: string) => void;
  options: readonly Option[];
  /** Label of the empty choice; omitted = no empty choice. */
  placeholder?: string;
  disabled?: boolean;
}) {
  const field = useField(error, hint);
  return (
    <div className={className}>
      <Label htmlFor={field.id} required={required}>
        {label}
      </Label>
      <select
        id={field.id}
        value={value}
        disabled={disabled}
        onChange={(e) => onValue(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={field.describedBy}
        aria-required={required}
        className={cn(control, "disabled:bg-cream", error && "border-sale")}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <Below field={field} error={error} hint={hint} />
    </div>
  );
}

export function CheckboxField({
  label,
  hint,
  checked,
  onChecked,
  className,
}: {
  label: ReactNode;
  hint?: string;
  checked: boolean;
  onChecked: (checked: boolean) => void;
  className?: string;
}) {
  return (
    <label className={cn("flex min-h-11 cursor-pointer items-center gap-3 py-1", className)}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChecked(e.target.checked)}
        className="size-5 shrink-0 accent-navy"
      />
      <span className="text-[15px]">
        {label}
        {hint && <span className="block text-sm text-muted">{hint}</span>}
      </span>
    </label>
  );
}

/** Group of related choices with one label and one error. */
export function FieldGroup({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  const field = useField(error, hint);
  return (
    <fieldset
      aria-describedby={field.describedBy}
      aria-invalid={error ? true : undefined}
      tabIndex={-1}
    >
      <legend className="mb-1.5 text-sm font-semibold">{label}</legend>
      {children}
      <Below field={field} error={error} hint={hint} />
    </fieldset>
  );
}

/** Start and end in Sarajevo time; empty = unlimited. */
export function PeriodFields({
  startsAt,
  endsAt,
  errors,
  onChange,
}: {
  startsAt: string;
  endsAt: string;
  errors: Record<string, string>;
  onChange: (key: "startsAt" | "endsAt", value: string) => void;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextField
        label="Početak"
        type="datetime-local"
        value={startsAt}
        onValue={(v) => onChange("startsAt", v)}
        error={errors.startsAt}
        hint="Prazno = odmah. Vrijeme u BiH."
      />
      <TextField
        label="Kraj"
        type="datetime-local"
        value={endsAt}
        onValue={(v) => onChange("endsAt", v)}
        error={errors.endsAt}
        hint="Prazno = bez kraja."
      />
    </div>
  );
}
