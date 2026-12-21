"use server";

import { CredentialsSignin } from "next-auth";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import { changePassword, updateProfile } from "@/server/account/profile";
import { hitAccountLimit } from "@/server/account/rate-limits";
import { signIn, signOut } from "@/server/auth/config";
import { requireUser } from "@/server/auth/guards";
import { changePasswordSchema, profileSchema } from "@/shared/schemas/account";
import { fieldErrors, type FieldErrors } from "@/shared/schemas/auth";

export type AccountActionResult =
  { status: "OK" } | { status: "ERROR"; message: string; fieldErrors?: FieldErrors };

const RETURN_TO = "/moj-nalog/podaci";
const FIX_ERRORS = "Provjerite označena polja.";
const RATE_LIMITED = "Previše pokušaja. Pokušajte ponovo za nekoliko minuta.";

export async function updateProfileAction(input: unknown): Promise<AccountActionResult> {
  const user = await requireUser({ returnTo: RETURN_TO });
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "ERROR", message: FIX_ERRORS, fieldErrors: fieldErrors(parsed.error) };
  }
  if (!(await hitAccountLimit("write", user.id))) {
    return { status: "ERROR", message: RATE_LIMITED };
  }
  await updateProfile(user.id, parsed.data);
  refresh();
  return { status: "OK" };
}

export async function changePasswordAction(input: unknown): Promise<AccountActionResult> {
  const user = await requireUser({ returnTo: RETURN_TO });
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "ERROR", message: FIX_ERRORS, fieldErrors: fieldErrors(parsed.error) };
  }
  const { currentPassword, newPassword } = parsed.data;
  const result = await changePassword(user.id, currentPassword, newPassword);
  if (result === "RATE_LIMITED") return { status: "ERROR", message: RATE_LIMITED };
  if (result === "WRONG_PASSWORD") {
    return {
      status: "ERROR",
      message: FIX_ERRORS,
      fieldErrors: { currentPassword: "Trenutna lozinka nije ispravna" },
    };
  }

  // Every session just ended, this one too: sign this browser in again.
  try {
    await signIn("credentials", {
      email: user.email,
      password: newPassword,
      scope: "customer",
      redirect: false,
    });
  } catch (error) {
    if (!(error instanceof CredentialsSignin)) throw error;
    // Login rate limit hit: the password is changed, the customer signs in later.
    await signOut({ redirect: false });
    redirect("/prijava");
  }
  // Redirect instead of returning: Next re-renders the page within this request,
  // where `auth()` still sees the old cookie; a redirect renders with the new one.
  redirect("/moj-nalog/podaci?lozinka=1");
}
