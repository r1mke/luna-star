"use client";

import Link from "next/link";

import { buttonClasses } from "@/components/ui";
import { resetPasswordAction } from "@/server/auth/actions";
import { LIMITS } from "@/shared/limits";
import { resetPasswordSchema } from "@/shared/schemas/auth";

import { FormMessage, SubmitButton, TextField, useAuthForm } from "./form-parts";

export function ResetForm({ token }: { token: string }) {
  const { state, formAction, onSubmit, errors } = useAuthForm(
    resetPasswordAction,
    resetPasswordSchema,
  );
  if (state.status === "success") {
    return (
      <div className="flex flex-col gap-5">
        <FormMessage state={state} />
        <Link href="/prijava" className={buttonClasses({ size: "lg", className: "w-full" })}>
          Prijavi se
        </Link>
      </div>
    );
  }
  return (
    <form action={formAction} onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <FormMessage state={state} />
      <input type="hidden" name="token" value={token} />
      <TextField
        name="password"
        label="Nova lozinka"
        type="password"
        autoComplete="new-password"
        required
        maxLength={LIMITS.PASSWORD_MAX}
        hint={`Najmanje ${LIMITS.PASSWORD_MIN} znakova.`}
        error={errors.password}
      />
      <TextField
        name="confirmPassword"
        label="Ponovite novu lozinku"
        type="password"
        autoComplete="new-password"
        required
        maxLength={LIMITS.PASSWORD_MAX}
        error={errors.confirmPassword}
      />
      <SubmitButton>Sačuvaj lozinku</SubmitButton>
    </form>
  );
}
