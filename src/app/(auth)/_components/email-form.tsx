"use client";

import { forgotPasswordAction, resendVerificationAction } from "@/server/auth/actions";
import { emailOnlySchema } from "@/shared/schemas/auth";

import { FormMessage, SubmitButton, TextField, useAuthForm } from "./form-parts";

/** Single e-mail field form: forgot password or resend verification link. */
export function EmailForm({ kind }: { kind: "forgot" | "resend" }) {
  const { state, formAction, onSubmit, errors } = useAuthForm(
    kind === "forgot" ? forgotPasswordAction : resendVerificationAction,
    emailOnlySchema,
  );
  if (state.status === "success") return <FormMessage state={state} />;
  return (
    <form action={formAction} onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <FormMessage state={state} />
      <TextField
        name="email"
        label="E-mail"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={state.values?.email}
        error={errors.email}
      />
      <SubmitButton>{kind === "forgot" ? "Pošalji link" : "Pošalji novi link"}</SubmitButton>
    </form>
  );
}
