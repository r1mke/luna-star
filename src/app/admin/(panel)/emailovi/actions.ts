"use server";

import { refresh } from "next/cache";

import type { AdminFormState } from "@/components/admin/form-state";
import {
  resetEmailTemplate,
  saveEmailTemplate,
  sendTestEmail,
} from "@/server/admin/email-templates";
import { requireAdmin } from "@/server/auth/guards";
import { invalidInput } from "@/server/orders/admin-action";
import { emailTemplateFormSchema, emailTemplateKeySchema } from "@/shared/schemas/email-template";

export async function saveEmailTemplateAction(
  _prev: AdminFormState,
  form: FormData,
): Promise<AdminFormState> {
  await requireAdmin({ role: "OWNER" });
  const parsed = emailTemplateFormSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalidInput(parsed.error);
  await saveEmailTemplate(parsed.data);
  refresh();
  return { status: "success", message: "Obavijest je spremljena." };
}

export async function resetEmailTemplateAction(
  _prev: AdminFormState,
  form: FormData,
): Promise<AdminFormState> {
  await requireAdmin({ role: "OWNER" });
  const parsed = emailTemplateKeySchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalidInput(parsed.error);
  await resetEmailTemplate(parsed.data.key);
  refresh();
  return { status: "success", message: "Vraćen je početni tekst." };
}

export async function sendTestEmailAction(
  _prev: AdminFormState,
  form: FormData,
): Promise<AdminFormState> {
  const user = await requireAdmin({ role: "OWNER" });
  const parsed = emailTemplateKeySchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalidInput(parsed.error);
  switch (await sendTestEmail(parsed.data.key, user)) {
    case "sent":
      return { status: "success", message: `Testni e-mail je poslan na ${user.email}.` };
    case "rate_limited":
      return { status: "error", message: "Previše testnih e-mailova. Pokušajte ponovo kasnije." };
    case "failed":
      return {
        status: "error",
        message: "E-mail nije poslan. Provjerite da li je slanje e-mailova podešeno.",
      };
  }
}
