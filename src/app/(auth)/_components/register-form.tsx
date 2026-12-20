"use client";

import Link from "next/link";

import { FieldError, fieldErrorId } from "@/components/ui";
import { registerAction } from "@/server/auth/actions";
import { LIMITS } from "@/shared/limits";
import { registerSchema } from "@/shared/schemas/auth";

import { FormMessage, SubmitButton, TextField, useAuthForm } from "./form-parts";

export function RegisterForm({ defaultEmail }: { defaultEmail?: string }) {
  const { state, formAction, onSubmit, errors } = useAuthForm(registerAction, registerSchema);

  if (state.status === "success") {
    return (
      <div className="flex flex-col gap-5">
        <FormMessage state={state} />
        <p className="text-[15px] leading-relaxed text-muted">
          Otvorite link iz e-maila da biste aktivirali nalog. Niste dobili e-mail? Provjerite
          neželjenu poštu ili{" "}
          <Link href="/potvrda-emaila" className="text-navy underline underline-offset-4">
            zatražite novi link
          </Link>
          .
        </p>
      </div>
    );
  }

  const v = state.values;
  return (
    <form action={formAction} onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <FormMessage state={state} />
      <TextField
        name="name"
        label="Ime i prezime"
        autoComplete="name"
        required
        maxLength={LIMITS.PERSON_NAME_MAX}
        defaultValue={v?.name}
        error={errors.name}
      />
      <TextField
        name="email"
        label="E-mail"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        maxLength={LIMITS.EMAIL_MAX}
        defaultValue={v?.email ?? defaultEmail}
        error={errors.email}
      />
      <TextField
        name="phone"
        label="Telefon (opcionalno)"
        type="tel"
        autoComplete="tel"
        inputMode="tel"
        placeholder="062 123 456"
        maxLength={LIMITS.PHONE_MAX}
        defaultValue={v?.phone}
        error={errors.phone}
      />
      <TextField
        name="password"
        label="Lozinka"
        type="password"
        autoComplete="new-password"
        required
        maxLength={LIMITS.PASSWORD_MAX}
        hint={`Najmanje ${LIMITS.PASSWORD_MIN} znakova. Duža fraza je sigurnija od komplikovane riječi.`}
        error={errors.password}
      />
      <TextField
        name="confirmPassword"
        label="Ponovite lozinku"
        type="password"
        autoComplete="new-password"
        required
        maxLength={LIMITS.PASSWORD_MAX}
        error={errors.confirmPassword}
      />
      <div>
        <label className="flex min-h-11 cursor-pointer items-start gap-3 text-[15px] leading-relaxed">
          <input
            type="checkbox"
            name="consent"
            className="mt-1 size-5 shrink-0 accent-navy"
            aria-invalid={errors.consent ? true : undefined}
            aria-describedby={errors.consent ? fieldErrorId("consent") : undefined}
          />
          <span>
            Saglasan/na sam s{" "}
            <Link href="/uslovi-koristenja" className="underline underline-offset-4">
              uslovima korištenja
            </Link>{" "}
            i{" "}
            <Link href="/politika-privatnosti" className="underline underline-offset-4">
              politikom privatnosti
            </Link>
            .
          </span>
        </label>
        <FieldError id={fieldErrorId("consent")} message={errors.consent} />
      </div>
      <SubmitButton>Napravi nalog</SubmitButton>
    </form>
  );
}
