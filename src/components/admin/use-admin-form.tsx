"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import type { z } from "zod";

import { cn } from "@/components/ui";
import { adminFieldErrors } from "@/shared/schemas/admin-common";

import { ADMIN_IDLE, FIX_ERRORS, type AdminFormAction, type AdminFormState } from "./form-state";

type Parse = (form: FormData) => { success: true } | { success: false; error: z.ZodError };

/**
 * Admin form: validates with the same zod schema as the server, then calls the
 * server action. The submit is dispatched by hand (not through `action=`)
 * because React clears uncontrolled fields after every form action, also when
 * the server rejected the input; `formAction` stays on the form for submits
 * before hydration.
 */
export function useAdminForm(action: AdminFormAction, parse: Parse) {
  const [state, formAction, pending] = useActionState(action, ADMIN_IDLE);
  const [client, setClient] = useState<{ after: AdminFormState; errors: Record<string, string> }>();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const { submitter } = event.nativeEvent as SubmitEvent;
    const form = new FormData(event.currentTarget, submitter);
    const result = parse(form);
    if (!result.success) {
      setClient({ after: state, errors: adminFieldErrors(result.error) });
      return;
    }
    setClient(undefined);
    startTransition(() => formAction(form));
  }

  // Client errors belong to the last server answer; a newer answer replaces them.
  const clientErrors = client?.after === state ? client.errors : undefined;
  const shown: AdminFormState = clientErrors
    ? { status: "error", message: FIX_ERRORS, fieldErrors: clientErrors }
    : state;
  return {
    pending,
    state: shown,
    errors: shown.fieldErrors ?? {},
    formProps: { action: formAction, onSubmit, noValidate: true },
  };
}

export function AdminFormMessage({ state }: { state: AdminFormState }) {
  if (!state.message) return null;
  const isError = state.status === "error";
  return (
    <p
      role={isError ? "alert" : "status"}
      className={cn(
        "mb-4 border-l-4 px-4 py-3 text-sm",
        isError ? "border-sale bg-[#FBEFEE] text-sale" : "border-gold bg-cream text-navy",
      )}
    >
      {state.message}
    </p>
  );
}
