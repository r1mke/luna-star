"use client";

import type { ComponentProps } from "react";
import { unstable_rethrow } from "next/navigation";
import type { UseFormRegisterReturn } from "react-hook-form";

import { FieldError, Input, Label, fieldErrorId } from "@/components/ui";

/** Labelled text input wired to react-hook-form, with its error message. */
export function FormField({
  id,
  label,
  error,
  hint,
  registration,
  required,
  ...props
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  registration: UseFormRegisterReturn;
} & Omit<ComponentProps<"input">, "id">) {
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div>
      <Label htmlFor={id} required={required}>
        {label}
      </Label>
      <Input
        id={id}
        errorId={error ? fieldErrorId(id) : undefined}
        aria-describedby={hintId}
        {...props}
        {...registration}
      />
      {hint && (
        <p id={hintId} className="mt-1 text-xs text-muted">
          {hint}
        </p>
      )}
      <FieldError id={fieldErrorId(id)} message={error} />
    </div>
  );
}

/** Whether a rejected server action is a redirect, which Next is already following. */
export function isNavigation(error: unknown): boolean {
  try {
    unstable_rethrow(error);
    return false;
  } catch {
    return true;
  }
}

export const CONNECTION_ERROR =
  "Veza sa serverom nije uspjela. Provjerite internet i pokušajte ponovo.";
