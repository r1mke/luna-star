"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";

import { clientIp } from "@/server/rate-limit";
import {
  emailOnlySchema,
  fieldErrors,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from "@/shared/schemas/auth";

import { CredentialsSignin } from "next-auth";

import { signIn, signOut } from "./config";
import { AUTH_TEXT, type AuthFormState } from "./form-state";
import type { LoginScope } from "./policy";
import { safeAdminRedirect, safeRedirect } from "./redirect";
import {
  registerUser,
  requestPasswordReset,
  resendVerification,
  resetPassword,
  verifyEmail,
} from "./service";

/**
 * Thin server actions: parse (shared zod schema) → service → response.
 * Next.js rejects cross-origin action POSTs (Origin vs Host), which is the
 * CSRF protection for all of them.
 */
const field = (fd: FormData, name: string) => {
  const v = fd.get(name);
  return typeof v === "string" ? v : undefined;
};

const defer = (task: () => Promise<unknown>) => after(task);
const requestIp = async () => clientIp(await headers());

async function login(scope: LoginScope, formData: FormData): Promise<AuthFormState> {
  const email = field(formData, "email") ?? "";
  const parsed = loginSchema.safeParse({ email, password: field(formData, "password") });
  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrors(parsed.error), values: { email } };
  }
  const target =
    scope === "admin"
      ? safeAdminRedirect(field(formData, "redirect"))
      : safeRedirect(field(formData, "redirect"), "/");
  try {
    await signIn("credentials", { ...parsed.data, scope, redirect: false });
  } catch (e) {
    if (e instanceof CredentialsSignin) {
      const message = e.code === "rate_limited" ? AUTH_TEXT.rateLimited : AUTH_TEXT.invalidLogin;
      return { status: "error", message, values: { email: parsed.data.email } };
    }
    throw e;
  }
  redirect(target);
}

export async function loginAction(_prev: AuthFormState, formData: FormData) {
  return login("customer", formData);
}

export async function adminLoginAction(_prev: AuthFormState, formData: FormData) {
  return login("admin", formData);
}

export async function registerAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const values = {
    name: field(formData, "name") ?? "",
    email: field(formData, "email") ?? "",
    phone: field(formData, "phone") ?? "",
  };
  const parsed = registerSchema.safeParse({
    ...values,
    password: field(formData, "password"),
    confirmPassword: field(formData, "confirmPassword"),
    consent: field(formData, "consent"),
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: AUTH_TEXT.fixErrors,
      fieldErrors: fieldErrors(parsed.error),
      values,
    };
  }
  const result = await registerUser(parsed.data, { ip: await requestIp(), defer });
  if (result.status === "rate_limited") {
    return { status: "error", message: AUTH_TEXT.rateLimited, values };
  }
  return { status: "success", message: AUTH_TEXT.registered };
}

export async function verifyEmailAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = verifyEmailSchema.safeParse({
    token: field(formData, "token"),
    password: field(formData, "password"),
  });
  if (!parsed.success) {
    const errors = fieldErrors(parsed.error);
    if (errors.token) return { status: "error", message: AUTH_TEXT.invalidLink };
    return { status: "error", fieldErrors: errors };
  }
  const result = await verifyEmail(parsed.data.token, parsed.data.password, {
    ip: await requestIp(),
    defer,
  });
  if (result.status === "rate_limited") return { status: "error", message: AUTH_TEXT.rateLimited };
  if (result.status !== "ok") return { status: "error", message: AUTH_TEXT.verifyFailed };
  const linked =
    result.linkedOrders > 0
      ? ` Ranije narudžbe s ovom adresom (${result.linkedOrders}) sada su vidljive u vašem nalogu.`
      : "";
  return {
    status: "success",
    message: `E-mail adresa je potvrđena. Sada se možete prijaviti.${linked}`,
  };
}

export async function resendVerificationAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = field(formData, "email") ?? "";
  const parsed = emailOnlySchema.safeParse({ email });
  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrors(parsed.error), values: { email } };
  }
  const result = await resendVerification(parsed.data.email, { ip: await requestIp(), defer });
  if (result.status === "rate_limited") {
    return { status: "error", message: AUTH_TEXT.rateLimited, values: { email } };
  }
  return { status: "success", message: AUTH_TEXT.resendSent };
}

export async function forgotPasswordAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = field(formData, "email") ?? "";
  const parsed = emailOnlySchema.safeParse({ email });
  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrors(parsed.error), values: { email } };
  }
  const result = await requestPasswordReset(parsed.data.email, { ip: await requestIp(), defer });
  if (result.status === "rate_limited") {
    return { status: "error", message: AUTH_TEXT.rateLimited, values: { email } };
  }
  return { status: "success", message: AUTH_TEXT.forgotSent };
}

export async function resetPasswordAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = resetPasswordSchema.safeParse({
    token: field(formData, "token"),
    password: field(formData, "password"),
    confirmPassword: field(formData, "confirmPassword"),
  });
  if (!parsed.success) {
    const errors = fieldErrors(parsed.error);
    if (errors.token) return { status: "error", message: AUTH_TEXT.invalidLink };
    return { status: "error", message: AUTH_TEXT.fixErrors, fieldErrors: errors };
  }
  const result = await resetPassword(parsed.data.token, parsed.data.password);
  if (result.status !== "ok") return { status: "error", message: AUTH_TEXT.invalidLink };
  // This browser's session (if any) is already invalid; clear its cookie too.
  await signOut({ redirect: false });
  return { status: "success", message: AUTH_TEXT.passwordChanged };
}

export async function signOutAction(formData: FormData): Promise<void> {
  const toAdmin = formData.get("scope") === "admin";
  await signOut({ redirect: false });
  redirect(toAdmin ? "/admin/prijava" : "/");
}
