"use client";

import Link from "next/link";

import { adminLoginAction, loginAction } from "@/server/auth/actions";
import { loginSchema } from "@/shared/schemas/auth";

import { FormMessage, SubmitButton, TextField, useAuthForm } from "./form-parts";

export function LoginForm({
  scope = "customer",
  redirectTo,
  defaultEmail,
}: {
  scope?: "customer" | "admin";
  redirectTo?: string;
  defaultEmail?: string;
}) {
  const { state, formAction, onSubmit, errors } = useAuthForm(
    scope === "admin" ? adminLoginAction : loginAction,
    loginSchema,
  );
  return (
    <form action={formAction} onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <FormMessage state={state} />
      {redirectTo && <input type="hidden" name="redirect" value={redirectTo} />}
      <TextField
        name="email"
        label="E-mail"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={state.values?.email ?? defaultEmail}
        error={errors.email}
      />
      <div>
        <TextField
          name="password"
          label="Lozinka"
          type="password"
          autoComplete="current-password"
          required
          error={errors.password}
        />
        <p className="mt-2 text-right text-sm">
          <Link
            href="/zaboravljena-lozinka"
            className="inline-flex min-h-11 items-center text-navy underline underline-offset-4"
          >
            Zaboravljena lozinka?
          </Link>
        </p>
      </div>
      <SubmitButton>Prijavi se</SubmitButton>
    </form>
  );
}
