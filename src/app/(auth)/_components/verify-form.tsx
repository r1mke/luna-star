"use client";

import Link from "next/link";

import { buttonClasses } from "@/components/ui";
import { verifyEmailAction } from "@/server/auth/actions";
import { verifyEmailSchema } from "@/shared/schemas/auth";

import { FormMessage, SubmitButton, TextField, useAuthForm } from "./form-parts";

/**
 * Verification needs the password chosen at registration (pre-hijacking
 * defence, see src/server/auth/README.md). It is a POST, so link scanners in
 * mail clients cannot use up the link.
 */
export function VerifyForm({ token }: { token: string }) {
  const { state, formAction, onSubmit, errors } = useAuthForm(verifyEmailAction, verifyEmailSchema);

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
        label="Lozinka"
        type="password"
        autoComplete="current-password"
        required
        error={errors.password}
      />
      <SubmitButton>Potvrdi e-mail</SubmitButton>
      <p className="text-sm text-muted">
        Ne sjećate se lozinke?{" "}
        <Link
          href="/zaboravljena-lozinka"
          className="inline-flex min-h-11 items-center font-semibold text-navy underline underline-offset-4"
        >
          Postavite novu
        </Link>
      </p>
      <p className="text-sm text-muted">
        Link ne radi?{" "}
        <Link
          href="/potvrda-emaila"
          className="inline-flex min-h-11 items-center font-semibold text-navy underline underline-offset-4"
        >
          Pošaljite novi link
        </Link>
      </p>
    </form>
  );
}
