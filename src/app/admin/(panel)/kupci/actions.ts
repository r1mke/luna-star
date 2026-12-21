"use server";

import type { AdminFormState } from "@/components/admin/form-state";
import { setCustomerBlocked, setCustomerFlag } from "@/server/admin/customers-moderation";
import { requireAdmin } from "@/server/auth/guards";
import { finish, invalidInput } from "@/server/orders/admin-action";
import { customerBlockSchema, customerFlagSchema } from "@/shared/schemas/admin-customers";

export async function setCustomerFlagAction(
  _prev: AdminFormState,
  form: FormData,
): Promise<AdminFormState> {
  const user = await requireAdmin();
  const parsed = customerFlagSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalidInput(parsed.error);
  return finish(
    await setCustomerFlag(parsed.data, user),
    parsed.data.flagged ? "Kupac je označen." : "Oznaka je uklonjena.",
  );
}

export async function setCustomerBlockedAction(
  _prev: AdminFormState,
  form: FormData,
): Promise<AdminFormState> {
  const user = await requireAdmin();
  const parsed = customerBlockSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalidInput(parsed.error);
  return finish(
    await setCustomerBlocked(parsed.data, user),
    parsed.data.blocked ? "Nalog je blokiran i odjavljen sa svih uređaja." : "Nalog je odblokiran.",
  );
}
