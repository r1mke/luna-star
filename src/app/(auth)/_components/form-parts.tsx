"use client";

import { useActionState, useState, type FormEvent } from "react";
import { useFormStatus } from "react-dom";
import type { ZodType } from "zod";

import { Button, FieldError, Input, Label, cn, fieldErrorId } from "@/components/ui";
import { IDLE, type AuthFormState } from "@/server/auth/form-state";
import { fieldErrors, type FieldErrors } from "@/shared/schemas/auth";

type Action = (prev: AuthFormState, formData: FormData) => Promise<AuthFormState>;

/**
 * Server action + client-side validation with the same zod schema the
 * server uses. Invalid input never leaves the browser; the server validates
 * again anyway.
 */
export function useAuthForm(action: Action, schema?: ZodType) {
  const [state, formAction] = useActionState(action, IDLE);
  const [clientErrors, setClientErrors] = useState<FieldErrors | null>(null);
  const [submitted, setSubmitted] = useState<AuthFormState>(IDLE);

  // A new server answer replaces client-side errors.
  if (submitted !== state) {
    setSubmitted(state);
    setClientErrors(null);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    if (!schema) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const result = schema.safeParse(data);
    if (!result.success) {
      event.preventDefault();
      setClientErrors(fieldErrors(result.error));
    } else {
      setClientErrors(null);
    }
  }

  const errors = clientErrors ?? state.fieldErrors ?? {};
  return { state, formAction, onSubmit, errors };
}

export function TextField({
  name,
  label,
  error,
  required,
  hint,
  ...props
}: {
  name: string;
  label: string;
  error?: string;
  required?: boolean;
  hint?: string;
} & Omit<React.ComponentProps<"input">, "name">) {
  const errorId = error ? fieldErrorId(name) : undefined;
  const hintId = hint ? `${name}-hint` : undefined;
  return (
    <div>
      <Label htmlFor={name} required={required}>
        {label}
      </Label>
      <Input
        id={name}
        name={name}
        required={required}
        errorId={errorId}
        aria-describedby={hintId}
        {...props}
      />
      {hint && !error && (
        <p id={hintId} className="mt-1.5 text-sm text-muted">
          {hint}
        </p>
      )}
      <FieldError id={fieldErrorId(name)} message={error} />
    </div>
  );
}

export function FormMessage({ state }: { state: AuthFormState }) {
  if (!state.message) return null;
  const isError = state.status === "error";
  return (
    <p
      role={isError ? "alert" : "status"}
      className={cn(
        "border-l-4 px-4 py-3 text-[15px] leading-relaxed",
        isError ? "border-sale bg-[#FBEFEE] text-sale" : "border-gold bg-cream text-navy",
      )}
    >
      {state.message}
    </p>
  );
}

export function SubmitButton({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="w-full tracking-wider uppercase" disabled={pending}>
      {pending ? "Molimo sačekajte…" : children}
    </Button>
  );
}
