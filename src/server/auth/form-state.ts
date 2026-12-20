import type { FieldErrors } from "@/shared/schemas/auth";

/** State returned by auth server actions to `useActionState` forms. */
export type AuthFormState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: FieldErrors;
  /** Non-secret values echoed back so the form keeps them (never passwords). */
  values?: Record<string, string>;
};

export const IDLE: AuthFormState = { status: "idle" };

/** Bosnian user-facing messages. Generic on purpose (CLAUDE.md rule 6). */
export const AUTH_TEXT = {
  invalidLogin: "Pogrešan e-mail ili lozinka.",
  rateLimited: "Previše pokušaja. Pokušajte ponovo za nekoliko minuta.",
  registered: "Ako adresa nije već registrovana, poslali smo vam e-mail za potvrdu.",
  forgotSent:
    "Ako postoji nalog s ovom adresom, poslali smo vam e-mail s linkom za novu lozinku. Link vrijedi 1 sat.",
  resendSent: "Ako postoji nepotvrđen nalog s ovom adresom, poslali smo novi e-mail za potvrdu.",
  invalidLink: "Link nije ispravan, već je iskorišten ili je istekao. Zatražite novi.",
  verifyFailed: "Pogrešna lozinka ili link nije ispravan, već je iskorišten ili je istekao.",
  passwordChanged: "Lozinka je promijenjena. Odjavljeni ste sa svih uređaja, prijavite se ponovo.",
  fixErrors: "Provjerite označena polja.",
} as const;
